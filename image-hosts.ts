// 이미지 최적화(/_next/image)를 허용할 외부 호스트.
// 목록에 없는 곳의 커버 이미지는 최적화 없이 원본 그대로 표시된다.
export const IMAGE_HOSTS = [
  "raw.githubusercontent.com",
  "velog.velcdn.com",
  "img1.daumcdn.net",
  "blog.kakaocdn.net",
  "t1.kakaocdn.net",
  "d2.naver.com",
  "miro.medium.com",
  "i.ibb.co",
  "i.postimg.cc",
  "encrypted-tbn0.gstatic.com",
  "blog.secureflag.com",
  "www.keycdn.com",
  "supertokens.com",
];

export const canOptimize = (src: string) => {
  try {
    const { protocol, hostname } = new URL(src);
    return protocol === "https:" && IMAGE_HOSTS.includes(hostname);
  } catch {
    return false;
  }
};
