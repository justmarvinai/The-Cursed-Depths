/// <reference types="vite/client" />

/** True in test builds. Release builds remove everything behind it. */
declare const __DEV_TOOLS__: boolean;

/** The number in package.json and the first letters of the commit, for example `0.11.4 · 3b5cd82`. */
declare const __VERSION__: string;
