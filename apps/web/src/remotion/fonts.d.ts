// Remotion's bundler emits imported fonts as URLs.
declare module "*.ttf" {
  const url: string;
  export default url;
}
