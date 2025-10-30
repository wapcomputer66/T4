import { NextResponse } from "next/server";

export async function GET() {
  try {
    // Check database connection
    const { db } = await import('@/lib/db');
    await db.$queryRaw`SELECT 1`;
    
    return NextResponse.json({ 
      status: "healthy",
      message: "Server is running properly",
      timestamp: new Date().toISOString(),
      database: "connected"
    });
  } catch (error) {
    return NextResponse.json({ 
      status: "unhealthy",
      message: "Server has issues",
      timestamp: new Date().toISOString(),
      database: "disconnected"
    }, { status: 500 });
  }
}

export async function HEAD() {
  try {
    // Quick health check for HEAD requests
    const { db } = await import('@/lib/db');
    await db.$queryRaw`SELECT 1`;
    
    return new Response(null, { status: 200 });
  } catch (error) {
    return new Response(null, { status: 500 });
  }
}