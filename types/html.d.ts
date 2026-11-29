// Pages Functions bundle an imported .html file as its text (used by the site's own functions, not in this repository).
declare module "*.html" {
  const text: string;
  export default text;
}
