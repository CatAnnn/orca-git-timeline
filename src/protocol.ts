export type Ref = { name: string; kind: 'local' | 'remote' | 'tag'; hash: string }
export type Commit = { hash: string; parents: string[]; author: string; date: string; title: string }
export type FileChange = { status: string; path: string }
export type Page = {
  branch: string
  head: string
  token: string
  scope: string
  refs: Ref[]
  refsLimited: boolean
  changes: FileChange[]
  count: number
  commits: Commit[]
  more: boolean
}
export type Detail = { message: string; files: FileChange[]; count: number }
export type Problem =
  | 'workspace'
  | 'remote'
  | 'repository'
  | 'missingGit'
  | 'tooLarge'
  | 'failed'
  | 'stale'
  | 'timeout'
export type Reply<T> = { data: T } | { error: Problem }
export type Query = { scope: string; offset: number; token?: string }
export type Selection = { hash: string; token: string }
declare module 'orca' {
  interface PluginRequests {
    'timeline.page': { input: Query; output: Reply<Page> }
    'timeline.detail': { input: Selection; output: Reply<Detail> }
  }
}
