const options = {
  host: "127.0.0.1",
  strictPort: true,
  port: 5174,
  proxy: { "/api": { target: "http://127.0.0.1:4000" } },
};
export default {
  server: options,
  preview: options,
  css: {
    preprocessorOptions: {
      scss: { quietDeps: true, silenceDeprecations: ["import"] },
    },
  },
};
