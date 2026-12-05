interface WebpackContext {
  keys(): string[];
  <T = unknown>(id: string): T;
}

interface ImportMeta {
  webpackContext?: (
    request: string,
    options?: {
      recursive?: boolean;
      regExp?: RegExp;
      mode?: "sync" | "eager" | "weak" | "lazy" | "lazy-once";
    },
  ) => WebpackContext;
}
