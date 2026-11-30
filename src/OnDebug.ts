// receives diagnostic messages while a page is parsed, such as which rule
// chose the container. the parser prints nothing itself
export type OnDebug = (message: string) => void
