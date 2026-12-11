import { notFound } from "next/navigation";
import ReactMarkdown from "react-markdown";
import {
  getCachedPublishedPosts,
  getCachedSingleBlogPost,
} from "@/services/notion-service";
import { canOptimize } from "@/image-hosts";
import { safeDecode } from "@/services/safe-decode";
import Link from "next/link";
import Sidebar from "@/components/ui/Sidebar";
import SearchBar from "@/components/ui/Tags";
import { PrismLight as SyntaxHighlighter } from "react-syntax-highlighter";
import { oneDark } from "react-syntax-highlighter/dist/cjs/styles/prism";
import Image from "next/image";
import dayjs from "dayjs";
import Footer from "@/components/Footer";
import Navbar from "@/components/ui/Navbar";
import remarkGfm from "remark-gfm";
import ScrollToTop from "@/components/ui/ScrollToTop";
import type { Metadata } from "next";

// 노션 변경이 약 1분 안에 반영되도록 짧게 설정
export const revalidate = 60;
export const dynamicParams = true;

export async function generateStaticParams(): Promise<{ slug: string }[]> {
  const posts = await getCachedPublishedPosts();
  // 최근 10개만 빌드 시 생성
  return posts.slice(0, 10).map((post) => ({ slug: post.slug }));
}

export async function generateMetadata({ params }): Promise<Metadata> {
  const { slug } = await params;
  const p = await getCachedSingleBlogPost(safeDecode(slug));

  if (!p) {
    return {
      title: "Post Not Found - Ylog",
      description: "The post you're looking for doesn't exist.",
    };
  }

  const post = p.post;

  return {
    title: `${post.title} - Ylog`,
    description: post.description || "Read this post on Ylog.",
    openGraph: {
      title: post.title,
      description: post.description || "",
      images: [
        {
          url: post.cover,
          width: 1200,
          height: 630,
          alt: post.title,
        },
      ],
    },
  };
}

const Post = async ({ params }) => {
  const { slug } = await params;
  const p = await getCachedSingleBlogPost(safeDecode(slug));

  if (!p) {
    notFound();
  }
  const post = p.post;

  return (
    <>
      <div className="min-h-screen bg-black-100">
        <Navbar />
        <ScrollToTop />
        <main className="mx-auto flex justify-between">
          <Sidebar />
          <article className="prose max-w-3xl mt-2 xl:mt-10 mx-auto font-nanum p-5 popupFromLeft w-full min-w-0">
            <div className="flex flex-col justify-center items-center">
              <h1 className="block text-white text-7xl font-bold font-nanum max-md:text-5xl text-center mb-4 leading-[5rem] max-md:leading-[3.75rem] word-break-keep-all break-words">
                {post.title}
              </h1>

              <div className="flex flex-col w-full">
                <span className="flex items-center justify-between text-white font-bold">
                  <p>Updated: {dayjs(post.created).format("YYYY-MM-DD")}</p>
                </span>
                <span className="flex flex-wrap gap-4">
                  {post.tags.map((tag) => (
                    <Link
                      href={`/tag/${encodeURIComponent(tag.name)}`}
                      key={tag.id}
                      className="bg-white text-black px-4 py-2 text-lg rounded-xl no-underline hover:bg-yellow"
                    >
                      {tag.name}
                    </Link>
                  ))}
                </span>
              </div>

              <Image
                className="rounded-xl object-cover"
                src={post.cover}
                unoptimized={!canOptimize(post.cover)}
                alt="cover image"
                layout="responsive"
                width={100}
                height={100}
              />

              <ReactMarkdown
                className={"reactMarkDown w-full break-keep"}
                remarkPlugins={[remarkGfm]}
                components={{
                  code({ className, ...props }) {
                    const hasLang = /language-(\w+)/.exec(className || "");
                    return hasLang ? (
                      <div className="w-[100%]">
                        <SyntaxHighlighter
                          style={oneDark}
                          language={hasLang[1]}
                          PreTag="div"
                          className="mockup-code scrollbar-thin scrollbar-track-base-content/5 scrollbar-thumb-base-content/40 scrollbar-track-rounded-md scrollbar-thumb-rounded"
                          showLineNumbers={true}
                          useInlineStyles={true}
                        >
                          {String(props.children).replace(/\n$/, "")}
                        </SyntaxHighlighter>
                      </div>
                    ) : (
                      <code className={`${className}`} {...props} />
                    );
                  },
                }}
              >
                {p.markdown}
              </ReactMarkdown>
              <div className="w-full flex justify-center items-center">
                <Footer />
              </div>
            </div>
          </article>
          <div className="flex flex-col sticky top-0 h-[calc(100vh)] p-5 sidebar min-w-[20rem]">
            <SearchBar />
          </div>
        </main>
      </div>
    </>
  );
};

export default Post;
