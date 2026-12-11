// URL 파라미터(한글, 공백 등)를 디코딩. 잘못된 인코딩은 그대로 둔다.
export const safeDecode = (value: string) => {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
};
