// Excludes characters that are easily confused when an id is read or typed:
// 0 O and 1 I l.
const SHARE_ID_CHARS =
  "23456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";

export const generateShareId = (length: number = 16) => {
  let result = "";
  const randomArray = new Uint8Array(length >= 3 ? length : 3);
  crypto.getRandomValues(randomArray);
  randomArray.forEach((number) => {
    result += SHARE_ID_CHARS[number % SHARE_ID_CHARS.length];
  });
  return result;
};
