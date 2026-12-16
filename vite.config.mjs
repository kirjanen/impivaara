export default {
  base: "./",
  server: {
    fs: {
      // Keep local work files and logs out of the development server.
      deny: [
        ".env",
        ".env.*",
        "*.{crt,pem}",
        "**/.git/**",
        "**/dist/Connections_incoming.txt",
        "**/*.log",
      ],
    },
  },
  build: { outDir: "build" },
};
