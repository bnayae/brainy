declare module "virtual:licences" {
  const texts: import("../../licences").LicenceText[];
  export default texts;
}
declare module "virtual:version" {
  const name: string;
  export default name;
}
