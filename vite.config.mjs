export default {
  base: "./",
  server: {
    watch: { ignored: ["**/server/data/**"] },

    fs: {
      // Keep local work files and logs out of the development server.
      deny: [
        "**/server/**",
        "**/deploy/**",
        "**/*.{tar.gz,tgz,db.gz,sqlite.gz,zip,key,pfx}",
        "**/*.{db,db-*,sqlite*,sql}",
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
