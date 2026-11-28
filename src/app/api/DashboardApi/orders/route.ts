import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import sql from '@/lib/db';

async function checkAdmin() {
  const session = await getSession();
  if (!session || session.role !== 'admin') {
    return { error: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };
  }
  return { session };
}

// ==================== GET /api/DashboardApi/orders ====================
export async function GET(req: NextRequest) {
  const { error } = await checkAdmin();
  if (error) return error;

  const searchParams = req.nextUrl.searchParams;
  const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);
  const limit = Math.max(1, parseInt(searchParams.get('limit') || '10', 10) || 10);
  const status = searchParams.get('status');
  const search = searchParams.get('search')?.trim();
  const offset = (page - 1) * limit;

  const conditions: string[] = [];
  const params: (string | number)[] = [];

  if (status && status !== 'all') {
    conditions.push(`o.status = $${params.length + 1}`);
    params.push(status);
  }

  if (search) {
    const idx = params.length + 1;
    conditions.push(
      `(o.orderid::text ILIKE $${idx} OR COALESCE(o.customer_name, CONCAT(u.firstname, ' ', u.lastname), '') ILIKE $${idx} OR COALESCE(o.customer_email, u.email, '') ILIKE $${idx} OR COALESCE(o.shipping_phone, '') ILIKE $${idx})`
    );
    params.push(`%${search}%`);
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const countQuery = `
    SELECT COUNT(*) as total
    FROM orders o
    LEFT JOIN users u ON o.userid = u.userid
    ${whereClause}
  `;
  const [countResult] = await sql.unsafe(countQuery, params);
  const total = Number(countResult?.total ?? 0);
  const totalPages = Math.max(1, Math.ceil(total / limit));

  const dataQuery = `
    SELECT
      o.orderid,
      o.userid,
      o.totalprice,
      o.status,
      o.createdat,
      o.shipping_address as "shippingAddress",
      o.shipping_phone as "shippingPhone",
      COALESCE(o.customer_name, NULLIF(TRIM(CONCAT(u.firstname, ' ', u.lastname)), ''), 'Guest Customer') as "customerName",
      COALESCE(o.customer_email, u.email) as "customerEmail",
      COALESCE(
        json_agg(
          json_build_object(
            'productId', p.productid,
            'productName', p.productname,
            'quantity', oi.quantity,
            'priceAtPurchase', oi.priceatpurchase,
            'image', p.productimage
          )
        ) FILTER (WHERE oi.orderitemsid IS NOT NULL),
        '[]'::json
      ) as items
    FROM orders o
    LEFT JOIN users u ON o.userid = u.userid
    LEFT JOIN orderitems oi ON o.orderid = oi.orderid
    LEFT JOIN products p ON oi.productid = p.productid
    ${whereClause}
    GROUP BY
      o.orderid,
      o.userid,
      o.totalprice,
      o.status,
      o.createdat,
      o.shipping_address,
      o.shipping_phone,
      o.customer_name,
      o.customer_email,
      u.firstname,
      u.lastname,
      u.email
    ORDER BY o.createdat DESC
    LIMIT $${params.length + 1}
    OFFSET $${params.length + 2}
  `;

  const orders = await sql.unsafe(dataQuery, [...params, limit, offset]);

  const formattedOrders = orders.map((o: any) => ({
    orderId: o.orderid,
    customer: {
      userId: o.userid ?? null,
      name: o.customerName || 'Guest Customer',
      email: o.customerEmail || null,
    },
    totalPrice: Number(o.totalprice),
    status: o.status,
    createdAt: o.createdat,
    items: Array.isArray(o.items) ? o.items : [],
    shippingAddress: o.shippingAddress,
    shippingPhone: o.shippingPhone,
  }));

  if (limit === 5 && !searchParams.has('page')) {
    return NextResponse.json(formattedOrders);
  }

  return NextResponse.json({
    orders: formattedOrders,
    pagination: { page, limit, total, totalPages },
  });
}

// PUT and DELETE remain the same as before
export async function PUT(req: NextRequest) {
  const { error } = await checkAdmin();
  if (error) return error;

  const { orderId, status } = await req.json();
  if (!orderId || isNaN(parseInt(orderId, 10))) {
    return NextResponse.json({ error: 'Invalid order ID' }, { status: 400 });
  }
  if (!['pending', 'confirmed', 'delivered', 'canceled'].includes(status)) {
    return NextResponse.json({ error: 'Invalid status value' }, { status: 400 });
  }

  try {
    await sql`
      UPDATE orders
      SET status = ${status}
      WHERE orderid = ${parseInt(orderId, 10)}
    `;
    return NextResponse.json({ success: true, status });
  } catch {
    return NextResponse.json({ error: 'Failed to update order' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const { error } = await checkAdmin();
  if (error) return error;

  const { searchParams } = new URL(req.url);
  const orderId = searchParams.get('orderId');
  if (!orderId || isNaN(parseInt(orderId, 10))) {
    return NextResponse.json({ error: 'Invalid order ID' }, { status: 400 });
  }

  try {
    await sql`DELETE FROM orderitems WHERE orderid = ${parseInt(orderId, 10)}`;
    await sql`DELETE FROM orders WHERE orderid = ${parseInt(orderId, 10)}`;
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: 'Failed to delete order' }, { status: 500 });
  }
}