import { NextRequest, NextResponse } from 'next/server';
import { getAsync, allAsync, runAsync, ensureDBInitialized } from '@/lib/db';
import { getUserFromRequest } from '@/lib/jwt';
import { writeFile, mkdir } from 'fs/promises';
import path from 'path';

// 배너 목록 조회
export async function GET(request: NextRequest) {
  try {
    await ensureDBInitialized();

    const payload = getUserFromRequest(request);
    if (!payload) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const user = await getAsync('SELECT role FROM users WHERE id = ?', [payload.oduserId]);
    if (!user || user.role !== 'ADMIN') {
      return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
    }

    const banners = await allAsync(`
      SELECT id, position, image_url, link_url, is_active, sort_order, created_at
      FROM banners
      ORDER BY position ASC, sort_order ASC
    `);

    return NextResponse.json({
      success: true,
      banners: banners.map(b => ({
        id: b.id,
        position: b.position,
        imageUrl: b.image_url,
        linkUrl: b.link_url,
        isActive: b.is_active === 1,
        sortOrder: b.sort_order,
        createdAt: b.created_at,
      })),
    });
  } catch (error) {
    console.error('Get banners error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}

// 배너 추가
export async function POST(request: NextRequest) {
  try {
    await ensureDBInitialized();

    const payload = getUserFromRequest(request);
    if (!payload) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const user = await getAsync('SELECT role FROM users WHERE id = ?', [payload.oduserId]);
    if (!user || user.role !== 'ADMIN') {
      return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
    }

    const formData = await request.formData();
    const position = formData.get('position') as string;
    const linkUrl = formData.get('linkUrl') as string || '';
    const file = formData.get('image') as File;

    if (!position || !file) {
      return NextResponse.json({ success: false, error: 'Missing required fields' }, { status: 400 });
    }

    // 파일 저장
    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);
    
    const uploadDir = path.join(process.cwd(), 'public', 'uploads', 'banners');
    await mkdir(uploadDir, { recursive: true });
    
    const fileName = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9.-]/g, '_')}`;
    const filePath = path.join(uploadDir, fileName);
    await writeFile(filePath, buffer);

    const imageUrl = `/uploads/banners/${fileName}`;

    const result = await runAsync(`
      INSERT INTO banners (position, image_url, link_url, is_active, sort_order)
      VALUES (?, ?, ?, 1, (SELECT COALESCE(MAX(sort_order), 0) + 1 FROM banners WHERE position = ?))
    `, [position, imageUrl, linkUrl, position]);

    return NextResponse.json({
      success: true,
      banner: {
        id: result.lastID,
        position,
        imageUrl,
        linkUrl,
        isActive: true,
      },
    });
  } catch (error) {
    console.error('Create banner error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}

// 배너 수정
export async function PATCH(request: NextRequest) {
  try {
    await ensureDBInitialized();

    const payload = getUserFromRequest(request);
    if (!payload) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const user = await getAsync('SELECT role FROM users WHERE id = ?', [payload.oduserId]);
    if (!user || user.role !== 'ADMIN') {
      return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
    }

    const formData = await request.formData();
    const id = formData.get('id') as string;
    const linkUrl = formData.get('linkUrl') as string;
    const isActive = formData.get('isActive') as string;
    const file = formData.get('image') as File | null;

    if (!id) {
      return NextResponse.json({ success: false, error: 'Missing banner ID' }, { status: 400 });
    }

    let imageUrl = null;
    if (file && file.size > 0) {
      const bytes = await file.arrayBuffer();
      const buffer = Buffer.from(bytes);
      
      const uploadDir = path.join(process.cwd(), 'public', 'uploads', 'banners');
      await mkdir(uploadDir, { recursive: true });
      
      const fileName = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9.-]/g, '_')}`;
      const filePath = path.join(uploadDir, fileName);
      await writeFile(filePath, buffer);

      imageUrl = `/uploads/banners/${fileName}`;
    }

    const updates: string[] = [];
    const params: any[] = [];

    if (linkUrl !== null && linkUrl !== undefined) {
      updates.push('link_url = ?');
      params.push(linkUrl);
    }

    if (isActive !== null && isActive !== undefined) {
      updates.push('is_active = ?');
      params.push(isActive === 'true' ? 1 : 0);
    }

    if (imageUrl) {
      updates.push('image_url = ?');
      params.push(imageUrl);
    }

    if (updates.length > 0) {
      updates.push('updated_at = CURRENT_TIMESTAMP');
      params.push(id);
      await runAsync(`UPDATE banners SET ${updates.join(', ')} WHERE id = ?`, params);
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Update banner error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}

// 배너 삭제
export async function DELETE(request: NextRequest) {
  try {
    await ensureDBInitialized();

    const payload = getUserFromRequest(request);
    if (!payload) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const user = await getAsync('SELECT role FROM users WHERE id = ?', [payload.oduserId]);
    if (!user || user.role !== 'ADMIN') {
      return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ success: false, error: 'Missing banner ID' }, { status: 400 });
    }

    await runAsync('DELETE FROM banners WHERE id = ?', [id]);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Delete banner error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
