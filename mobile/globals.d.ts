declare module "process" {
  const process: { env: { NODE_ENV?: string } & Record<string, string | undefined> };
  export default process;
}
