import { NextRequest, NextResponse } from "next/server";
import { queryAll, runReturning } from "@/lib/db";
import { putFile } from "@/lib/storage";

const KNOWN_TYPES = [
  "listing",
  "agent_spotlight",
  "company_promo",
  "team_promo",
  "birthday",
  "anniversary",
  "welcome",
  "holiday",
  "sale_congrats",
  "custom",
];

export async function GET() {
  const flyers = await queryAll(
    `SELECT flyers.*,
            agents.name as agent_name,
            listings.address as listing_address
     FROM flyers
     LEFT JOIN agents ON flyers.subject_type = 'agent' AND agents.id = flyers.subject_id
     LEFT JOIN listings ON flyers.subject_type = 'listing' AND listings.id = flyers.subject_id
     ORDER BY flyers.created_at DESC`
  );
  return NextResponse.json(flyers);
}

/**
 * Manually add a finished flyer to the library -- one you already made in
 * Canva (or anywhere else) rather than one the app generated. Accepts an
 * image (png/jpg, for sharing/downloading) and/or a PDF (for printing);
 * at least one is required. Uploaded flyers are marked "approved"
 * immediately since you chose to add them yourself.
 */
export async function POST(req: NextRequest) {
  const form = await req.formData();
  const title = (form.get("title") as string | null)?.trim();
  const flyerType = (form.get("flyer_type") as string | null) || "custom";
  const subjectType = (form.get("subject_type") as string | null) || null;
  const subjectIdRaw = form.get("subject_id") as string | null;
  const subjectId = subjectIdRaw ? Number(subjectIdRaw) : null;
  const imageFile = form.get("image") as File | null;
  const pdfFile = form.get("pdf") as File | null;

  if (!title) {
    return NextResponse.json({ error: "A title is required." }, { status: 400 });
  }
  if (!KNOWN_TYPES.includes(flyerType)) {
    return NextResponse.json({ error: "Unknown flyer type." }, { status: 400 });
  }
  if (!imageFile && !pdfFile) {
    return NextResponse.json(
      { error: "Upload an image (to share/download) and/or a PDF (to print)." },
      { status: 400 }
    );
  }

  const row = await runReturning<{ id: number }>(
    `INSERT INTO flyers (flyer_type, title, subject_type, subject_id, source, status, approved_at)
     VALUES ($1, $2, $3, $4, 'uploaded', 'approved', NOW())
     RETURNING id`,
    [flyerType, title, subjectType, subjectId]
  );
  const id = row!.id;

  let imagePath: string | null = null;
  let pdfPath: string | null = null;

  if (imageFile) {
    const buffer = Buffer.from(await imageFile.arrayBuffer());
    const ext = imageFile.type === "image/png" ? "png" : "jpg";
    imagePath = await putFile(`flyers/${id}/image.${ext}`, buffer, imageFile.type || "image/jpeg");
  }
  if (pdfFile) {
    const buffer = Buffer.from(await pdfFile.arrayBuffer());
    pdfPath = await putFile(`flyers/${id}/flyer.pdf`, buffer, "application/pdf");
  }

  await runReturning(
    "UPDATE flyers SET image_path = $1, pdf_path = $2 WHERE id = $3 RETURNING id",
    [imagePath, pdfPath, id]
  );

  return NextResponse.json({ id });
}
