import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import sql from '@/lib/db';

interface CheckoutItemInput {
  productId?: number | string;
  productid?: number | string;
  quantity?: number;
}

export async function POST(req: Request) {
  try {
    const session = await getSession();
    const userId: number | null = session?.userId ?? null;

    const body = await req.json().catch(() => null);
    const shippingAddress =
      typeof body?.shippingAddress === 'string' ? body.shippingAddress.trim() : '';
    const shippingPhone =
      typeof body?.shippingPhone === 'string' ? body.shippingPhone.trim() : '';

    let customerName =
      typeof body?.customerName === 'string' ? body.customerName.trim() : '';
    let customerEmail =
      typeof body?.customerEmail === 'string'
        ? body.customerEmail.trim().toLowerCase()
        : '';

    if (!customerName || !shippingPhone || !shippingAddress) {
      return NextResponse.json(
        { error: 'Full name, phone, and shipping address are required' },
        { status: 400 }
      );
    }

    // Load user info if logged in
    if (userId) {
      const [dbUser] = await sql`
        SELECT firstname, lastname, email
        FROM users
        WHERE userid = ${userId}
      `;
      if (dbUser) {
        if (!customerName) {
          customerName = `${dbUser.firstname ?? ''} ${dbUser.lastname ?? ''}`.trim();
        }
        if (!customerEmail) {
          customerEmail = dbUser.email ?? '';
        }
      }
    }

    // Build normalized order lines from DB cart (logged-in) or request items (guest)
    type OrderLine = {
      productid: number;
      quantity: number;
      price: number;
      stock: number;
    };

    let orderLines: OrderLine[] = [];

    if (userId) {
      const dbCart = await sql`
        SELECT ci.productid, ci.quantity, p.price, p.stock
        FROM cart_items ci
        JOIN products p ON ci.productid = p.productid
        WHERE ci.userid = ${userId}
          AND COALESCE(p.is_deleted, false) = false
          AND COALESCE(p.archived_by_category, false) = false
      `;

      orderLines = dbCart.map((row: any) => ({
        productid: Number(row.productid),
        quantity: Number(row.quantity),
        price: Number(row.price),
        stock: Number(row.stock),
      }));
    } else {
      const rawItems: CheckoutItemInput[] = Array.isArray(body?.items) ? body.items : [];

      // Merge duplicate productIds if any
      const mergedQty = new Map<number, number>();
      for (const item of rawItems) {
        const pid = Number(item?.productId ?? item?.productid);
        const qty = Number(item?.quantity);
        if (!Number.isInteger(pid) || pid <= 0 || !Number.isInteger(qty) || qty <= 0) {
          continue;
        }
        mergedQty.set(pid, (mergedQty.get(pid) ?? 0) + qty);
      }

      const productIds = Array.from(mergedQty.keys());
      if (productIds.length > 0) {
        const dbProducts = await sql`
          SELECT productid, price, stock
          FROM products
          WHERE productid = ANY(${productIds})
            AND COALESCE(is_deleted, false) = false
            AND COALESCE(archived_by_category, false) = false
        `;

        for (const p of dbProducts as any[]) {
          const pid = Number(p.productid);
          orderLines.push({
            productid: pid,
            quantity: mergedQty.get(pid) ?? 0,
            price: Number(p.price),
            stock: Number(p.stock),
          });
        }
      }
    }

    if (orderLines.length === 0) {
      return NextResponse.json({ error: 'Cart is empty' }, { status: 400 });
    }

    // Validate stock from DB
    for (const item of orderLines) {
      if (item.quantity <= 0 || item.quantity > item.stock) {
        return NextResponse.json(
          { error: `Product ${item.productid} only has ${item.stock} in stock` },
          { status: 400 }
        );
      }
    }

    const total = orderLines.reduce(
      (sum, item) => sum + item.price * item.quantity,
      0
    );

    const [order] = await sql`
      INSERT INTO orders (
        userid,
        customer_name,
        customer_email,
        totalprice,
        status,
        shipping_address,
        shipping_phone
      )
      VALUES (
        ${userId},
        ${customerName},
        ${customerEmail || null},
        ${total},
        'pending',
        ${shippingAddress},
        ${shippingPhone}
      )
      RETURNING orderid
    `;

    for (const item of orderLines) {
      await sql`
        INSERT INTO orderitems (orderid, productid, quantity, priceatpurchase)
        VALUES (${order.orderid}, ${item.productid}, ${item.quantity}, ${item.price})
      `;

      await sql`
        UPDATE products
        SET stock = stock - ${item.quantity}
        WHERE productid = ${item.productid}
      `;
    }

    if (userId) {
      await sql`DELETE FROM cart_items WHERE userid = ${userId}`;
    }

    return NextResponse.json({ orderId: order.orderid }, { status: 201 });
  } catch (err) {
    console.error('Checkout error:', err);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}