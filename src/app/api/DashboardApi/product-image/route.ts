// app/api/product-image/route.ts
import { NextResponse } from 'next/server';
import sql from '@/lib/db';
import { createClient } from '@supabase/supabase-js';

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const productId = searchParams.get('productId');
    const imageUrl = searchParams.get('imageUrl');

    if (!productId || !imageUrl) {
      return NextResponse.json({ error: 'Missing productId or imageUrl' }, { status: 400 });
    }

    // 1. Delete the record from database
    const result = await sql`
      DELETE FROM productimages 
      WHERE productid = ${parseInt(productId)} AND imagepath = ${imageUrl}
      RETURNING imagepath
    `;

    if (result.length === 0) {
      return NextResponse.json({ error: 'Image not found' }, { status: 404 });
    }

    // 2. Delete from Supabase Storage if imageUrl points to bucket "media"
    const marker = '/storage/v1/object/public/media/';
    const idx = imageUrl.indexOf(marker);
    if (idx !== -1) {
      const storagePath = decodeURIComponent(imageUrl.slice(idx + marker.length));
      const { error: storageErr } = await supabaseAdmin.storage
        .from('media')
        .remove([storagePath]);
      if (storageErr) {
        console.warn('Could not delete from Supabase Storage:', storageErr.message);
      }
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Delete image error:', error);
    return NextResponse.json({ error: 'Failed to delete image' }, { status: 500 });
  }
}