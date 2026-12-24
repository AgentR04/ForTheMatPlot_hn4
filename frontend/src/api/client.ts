import { MutationCache, QueryCache, QueryClient, useMutation, useQuery, useQueryClient, type UseQueryResult } from '@tanstack/react-query'
import { useToast } from '../ui/kit'
import type { components, paths } from './schema'

export type S = components['schemas']

export class ApiError extends Error {
  status: number
  field: string | null
  constructor(message: string, status: number, field: string | null = null) {
    super(message)
    this.status = status
    this.field = field
  }
}

type Method = 'get' | 'post' | 'put' | 'patch'
type PathsWith<M extends Method> = {
  [P in keyof paths]: paths[P] extends Record<M, { responses: unknown }> ? P : never
}[keyof paths]
type Op<P extends keyof paths, M extends Method> = paths[P][M]
type Ok<T> = T extends { responses: infer R }
  ? R extends { 200: { content: { 'application/json': infer J } } } ? J
    : R extends { 201: { content: { 'application/json': infer J } } } ? J
    : void
  : never
type Body<T> = T extends { requestBody: { content: { 'application/json': infer J } } } ? J : undefined
type Query<T> = T extends { parameters: { query?: infer Q } } ? Q : never
type PathArgs<T> = T extends { parameters: { path: infer Q } } ? Q : undefined

export type Options<P extends keyof paths, M extends Method> = {
  path?: PathArgs<Op<P, M>>
  query?: Query<Op<P, M>>
  body?: Body<Op<P, M>>
}

export async function call<M extends Method, P extends PathsWith<M>>(
  method: M, path: P, options: Options<P, M> = {},
): Promise<Ok<Op<P, M>>> {
  let url = path as string
  for (const [key, value] of Object.entries(options.path ?? {})) url = url.replace(`{${key}}`, encodeURIComponent(String(value)))
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(options.query ?? {})) {
    if (value !== undefined && value !== null && value !== '' && value !== false) query.set(key, String(value))
  }
  if (query.size) url += `?${query}`

  let response: Response
  try {
    response = await fetch(url, {
      method: method.toUpperCase(),
      headers: options.body === undefined ? undefined : { 'content-type': 'application/json' },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    })
  } catch {
    throw new ApiError('The plant server cannot be reached. Check the connection and try again.', 0)
  }
  const text = await response.text()
  let data: unknown
  try { data = text ? JSON.parse(text) : undefined } catch { data = undefined }
  if (!response.ok) {
    const error = data as { message?: string; field?: string | null } | undefined
    throw new ApiError(error?.message ?? `The plant server had a problem (${response.status}). Try again in a moment.`,
      error?.message ? response.status : response.status >= 500 ? 0 : response.status, error?.field ?? null)
  }
  return data as Ok<Op<P, M>>
}

/** A sign-in that has run out shows up in whichever request comes next. Asking who is signed in then leads to the sign-in page. */
const signedOut = (error: unknown) => {
  if (error instanceof ApiError && error.status === 401) void queryClient.invalidateQueries({ queryKey: ['session'] })
}
export const queryClient: QueryClient = new QueryClient({
  queryCache: new QueryCache({ onError: signedOut }),
  mutationCache: new MutationCache({ onError: signedOut }),
  defaultOptions: {
    queries: {
      staleTime: 15_000,
      retry: (count, error) => error instanceof ApiError && error.status === 0 && count < 2,
    },
  },
})

export function useApi<P extends PathsWith<'get'>>(
  path: P, options: Options<P, 'get'> = {}, extra: { enabled?: boolean; keep?: boolean; refetchInterval?: number } = {},
) {
  type Data = Ok<Op<P, 'get'>>
  const result = useQuery<unknown, ApiError>({
    queryKey: [path, options.path ?? null, options.query ?? null],
    queryFn: () => call('get', path, options),
    enabled: extra.enabled,
    refetchInterval: extra.refetchInterval,
    placeholderData: extra.keep ? (previous: unknown) => previous : undefined,
  })
  return result as UseQueryResult<Data, ApiError>
}

/** Any write can move weights, flags and totals, so every list on screen is refreshed after one. */
export function useSend<M extends 'post' | 'put' | 'patch', P extends PathsWith<M>>(method: M, path: P) {
  const client = useQueryClient()
  const toast = useToast()
  const refresh = () => client.invalidateQueries({ predicate: (q) => q.queryKey[0] !== '/api/config' })
  return useMutation<Ok<Op<P, M>>, ApiError, Options<P, M>>({
    mutationFn: (options) => call(method, path, options),
    // Not awaited: the refresh can unmount the form that called, and its own onSuccess would then never run.
    onSuccess: () => { void refresh() },
    // 409 means someone else got there first. The refresh may replace the form, so the reason goes in a toast.
    onError: (error) => { if (error.status === 409) { toast(error.message); void refresh() } },
  })
}
