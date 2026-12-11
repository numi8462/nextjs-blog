import NotionService from "@/services/notion-service";
import { isNotionClientError } from "@notionhq/client";

const BLOCK_ID =
  /^[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}$/i;

// 노션 업로드 이미지를 요청 시점의 새 URL로 연결
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ blockId: string }> },
) {
  const { blockId } = await params;
  if (!BLOCK_ID.test(blockId)) return new Response(null, { status: 404 });

  try {
    const url = await new NotionService().getPublishedImageUrl(blockId);
    if (!url) return new Response(null, { status: 404 });

    // 노션 URL 유효시간(1시간)보다 짧게 캐시
    return new Response(null, {
      status: 302,
      headers: {
        Location: url,
        "Cache-Control": "public, max-age=1800, s-maxage=1800",
      },
    });
  } catch (error) {
    if (isNotionClientError(error) && error.code === "object_not_found")
      return new Response(null, { status: 404 });
    throw error;
  }
}
