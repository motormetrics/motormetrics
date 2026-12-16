// Remotion's bundler emits imported fonts as URLs.
declare module "*.ttf" {
  const url: string;
  export default url;
}

// Audio imports come out as URLs the same way.
declare module "*.mp3" {
  const url: string;
  export default url;
}
