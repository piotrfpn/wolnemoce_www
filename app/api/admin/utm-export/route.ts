import { NextResponse, type NextRequest } from "next/server";
import {
  executeAdminAcquisitionCsvExport,
  type ExportAuthClient,
} from "@/lib/admin/utmReport";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const supabase = (await createClient()) as unknown as ExportAuthClient;

    const result = await executeAdminAcquisitionCsvExport({
      searchParams: request.nextUrl.searchParams,
      authClient: supabase,
    });

    if (!result.ok) {
      return NextResponse.json(result.body, {
        status: result.status,
        headers: result.headers,
      });
    }

    return new NextResponse(result.csv, {
      status: result.status,
      headers: result.headers,
    });
  } catch {
    console.error("Admin acquisition CSV export initialization failed");

    return NextResponse.json(
      { error: "Could not generate CSV export" },
      {
        status: 500,
        headers: { "Cache-Control": "no-store" },
      }
    );
  }
}
