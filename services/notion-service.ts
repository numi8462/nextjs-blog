import { BlogPost, PostPage, Tag } from "@/@types/schema";
import { APIErrorCode, Client, isNotionClientError } from "@notionhq/client";
import { NotionToMarkdown } from "notion-to-md";
import { cache } from "react";

const defaultCover =
  "https://raw.githubusercontent.com/numi8462/nextjs-blog/main/public/cover/webdev.png";

export default class NotionService {
  client: Client;
  n2m: NotionToMarkdown;

  constructor() {
    this.client = new Client({ auth: process.env.NOTION_ACCESS_TOKEN });
    this.n2m = new NotionToMarkdown({ notionClient: this.client });

    // 노션에 직접 올린 이미지의 URL은 1시간 뒤 만료되므로, 캐시되는 본문에는
    // 만료되지 않는 프록시 경로를 넣는다. (외부 링크 이미지는 기본 변환 사용)
    this.n2m.setCustomTransformer("image", async (block: any) => {
      if (block.image?.type !== "file") return false;
      const alt = NotionService.toPlainText(block.image.caption)
        .replace(/[\[\]\r\n]+/g, " ")
        .trim();
      return `![${alt}](/api/notion-image/${block.id})`;
    });
  }

  private async withRetry<T>(
    fn: () => Promise<T>,
    retries = 5,
    delay = 1000,
  ): Promise<T> {
    try {
      return await fn();
    } catch (error) {
      if (
        isNotionClientError(error) &&
        error.code === APIErrorCode.RateLimited &&
        retries > 0
      ) {
        console.log(
          `Rate limited. ${delay}ms 후 재시도... (남은 횟수: ${retries})`,
        );
        await new Promise((res) => setTimeout(res, delay));
        return this.withRetry(fn, retries - 1, delay * 2);
      }
      throw error;
    }
  }

  async getPublishedPosts(): Promise<BlogPost[]> {
    const database = NotionService.getDatabaseId();
    const pages: any[] = [];
    let cursor: string | undefined;

    // 노션은 한 번에 최대 100개만 돌려주므로 끝까지 이어서 조회
    do {
      const response = await this.withRetry(() =>
        this.client.databases.query({
          database_id: database,
          filter: { property: "퍼블리시", checkbox: { equals: true } },
          sorts: [{ property: "생성일", direction: "descending" }],
          start_cursor: cursor,
        }),
      );
      pages.push(...response.results);
      cursor = response.next_cursor ?? undefined;
    } while (cursor);

    return pages.map(NotionService.pageToPostTransformer);
  }

  async getPostContent(pageId: string): Promise<string> {
    return this.withRetry(async () => {
      const mdblocks = await this.n2m.pageToMarkdown(pageId);
      return this.n2m.toMarkdownString(mdblocks).parent ?? "";
    });
  }

  /** 퍼블리시된 글에 속한 업로드 이미지의 (만료 전) URL. 그 외에는 null */
  async getPublishedImageUrl(blockId: string): Promise<string | null> {
    let block: any = await this.withRetry(() =>
      this.client.blocks.retrieve({ block_id: blockId }),
    );
    if (block.type !== "image" || block.image.type !== "file") return null;
    const url: string = block.image.file.url;

    // 이미지는 토글, 컬럼 등에 중첩될 수 있어 상위 페이지까지 거슬러 올라간다
    for (let depth = 0; block.parent?.type === "block_id"; depth++) {
      if (depth >= 5) return null;
      const parentId = block.parent.block_id;
      block = await this.withRetry(() =>
        this.client.blocks.retrieve({ block_id: parentId }),
      );
    }
    if (block.parent?.type !== "page_id") return null;

    const pageId = block.parent.page_id;
    const page: any = await this.withRetry(() =>
      this.client.pages.retrieve({ page_id: pageId }),
    );
    const normalize = (id?: string) => id?.replace(/-/g, "");
    const isPublished =
      normalize(page.parent?.database_id) ===
        normalize(NotionService.getDatabaseId()) &&
      page.properties["퍼블리시"]?.checkbox === true &&
      !page.archived;

    return isPublished ? url : null;
  }

  private static getDatabaseId(): string {
    const database = process.env.NOTION_BLOG_DATABASE_ID;
    if (!database)
      throw new Error(
        "NOTION_BLOG_DATABASE_ID 환경 변수가 설정되지 않았습니다.",
      );
    return database;
  }

  private static toPlainText(richText?: { plain_text: string }[]): string {
    return richText?.map((text) => text.plain_text).join("") ?? "";
  }

  private static pageToPostTransformer(page: any): BlogPost {
    let cover = page.properties["커버"]?.url || "";
    const tags = page.properties["태그"]?.multi_select || [];

    if (!cover) {
      switch (true) {
        case tags.some((tag) => tag.name === "weekly"):
          cover =
            "https://raw.githubusercontent.com/numi8462/nextjs-blog/main/public/cover/weeklypaper.png";
          break;
        case tags.some((tag) => tag.name === "programmers"):
          cover =
            "https://raw.githubusercontent.com/numi8462/nextjs-blog/main/public/cover/programmers.png";
          break;
        case tags.some((tag) => tag.name === "codeit"):
          cover =
            "https://raw.githubusercontent.com/numi8462/nextjs-blog/main/public/cover/codeit.png";
          break;
        case tags.some((tag) => tag.name === "javascript"):
          cover =
            "https://raw.githubusercontent.com/numi8462/nextjs-blog/main/public/cover/js.jpeg";
          break;
        case tags.some((tag) => tag.name === "typescript"):
          cover =
            "https://raw.githubusercontent.com/numi8462/nextjs-blog/main/public/cover/ts.png";
          break;
        default:
          cover = defaultCover;
          break;
      }
    }

    return {
      id: page.id,
      cover,
      title:
        NotionService.toPlainText(page.properties["이름"]?.title) || "제목 없음",
      tags,
      description:
        NotionService.toPlainText(page.properties["설명"]?.rich_text) ||
        "설명 없음",
      created:
        page.properties["생성일"]?.created_time || new Date().toISOString(),
      updated:
        page.properties["수정일"]?.last_edited_time || new Date().toISOString(),
      slug: page.properties["수식"]?.formula?.string || "수식 없음",
    };
  }
}

export const getCachedPublishedPosts = cache(() =>
  new NotionService().getPublishedPosts(),
);

export const getCachedAllTags = cache(async (): Promise<Tag[]> => {
  const posts = await getCachedPublishedPosts(); // 별도 API 호출 없이 재활용

  const tagCounts: {
    [tag: string]: { count: number; color: string; id: string };
  } = {};

  posts.forEach((post) => {
    post.tags.forEach((tag: any) => {
      if (tagCounts[tag.name]) {
        tagCounts[tag.name].count++;
      } else {
        tagCounts[tag.name] = {
          count: 1,
          color: tag.color || "#f9f9f9",
          id: tag.id,
        };
      }
    });
  });

  return Object.entries(tagCounts).map(([name, { count, color, id }]) => ({
    id,
    name,
    count,
    color,
  }));
});

export const getCachedTotalPostCount = cache(async (): Promise<number> => {
  const posts = await getCachedPublishedPosts();
  return posts.length;
});

export const getCachedPostsByTag = cache(
  async (tag: string): Promise<BlogPost[]> => {
    const posts = await getCachedPublishedPosts();
    return posts.filter((post) => post.tags.some((t) => t.name === tag));
  },
);

export const getCachedSingleBlogPost = cache(
  async (slug: string): Promise<PostPage | null> => {
    const posts = await getCachedPublishedPosts();
    const post = posts.find((p) => p.slug === slug);
    if (!post) return null;

    const markdown = await new NotionService().getPostContent(post.id);
    return { post, markdown };
  },
);
