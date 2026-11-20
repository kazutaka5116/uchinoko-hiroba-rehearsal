import type { Comment, Me, Pet, PetInput, Post } from './types'

/** API がエラーを返したときの例外。message はそのまま画面に出せる日本語。 */
export class ApiError extends Error {
  readonly status: number
  readonly errors: Record<string, string>

  constructor(status: number, message: string, errors: Record<string, string> = {}) {
    super(message)
    this.status = status
    this.errors = errors
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers)
  if (init.body && !(init.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json')
  }
  const res = await fetch(path, { ...init, headers, credentials: 'same-origin' })
  if (!res.ok) {
    const body = await res.json().catch(() => null)
    throw new ApiError(res.status, body?.message ?? `エラーが発生しました（${res.status}）`, body?.errors ?? {})
  }
  if (res.status === 204) {
    return undefined as T
  }
  return res.json() as Promise<T>
}

const json = (body: unknown) => JSON.stringify(body)

export const api = {
  // 認証
  me: () => request<Me>('/api/auth/me'),
  login: (email: string, password: string) =>
    request<Me>('/api/auth/login', { method: 'POST', body: json({ email, password }) }),
  register: (email: string, password: string, displayName: string) =>
    request<Me>('/api/auth/register', { method: 'POST', body: json({ email, password, displayName }) }),
  logout: () => request<void>('/api/auth/logout', { method: 'POST' }),

  // ペット
  searchPets: (q = '') => request<Pet[]>(`/api/pets?q=${encodeURIComponent(q)}`),
  getPet: (id: number) => request<Pet>(`/api/pets/${id}`),
  myPets: () => request<Pet[]>('/api/me/pets'),
  following: () => request<Pet[]>('/api/me/following'),
  createPet: (input: PetInput) => request<Pet>('/api/pets', { method: 'POST', body: json(input) }),
  updatePet: (id: number, input: PetInput) => request<Pet>(`/api/pets/${id}`, { method: 'PUT', body: json(input) }),
  updateAvatar: (id: number, image: File) => {
    const form = new FormData()
    form.append('image', image)
    return request<Pet>(`/api/pets/${id}/avatar`, { method: 'POST', body: form })
  },
  follow: (petId: number) => request<void>(`/api/pets/${petId}/follow`, { method: 'PUT' }),
  unfollow: (petId: number) => request<void>(`/api/pets/${petId}/follow`, { method: 'DELETE' }),

  // 投稿
  timeline: (page = 0) => request<Post[]>(`/api/timeline?page=${page}`),
  petPosts: (petId: number, page = 0) => request<Post[]>(`/api/pets/${petId}/posts?page=${page}`),
  getPost: (id: number) => request<Post>(`/api/posts/${id}`),
  createPost: (petId: number, caption: string, image: File) => {
    const form = new FormData()
    form.append('petId', String(petId))
    form.append('caption', caption)
    form.append('image', image)
    return request<Post>('/api/posts', { method: 'POST', body: form })
  },
  deletePost: (id: number) => request<void>(`/api/posts/${id}`, { method: 'DELETE' }),
  like: (id: number) => request<void>(`/api/posts/${id}/like`, { method: 'PUT' }),
  unlike: (id: number) => request<void>(`/api/posts/${id}/like`, { method: 'DELETE' }),
  comments: (postId: number) => request<Comment[]>(`/api/posts/${postId}/comments`),
  addComment: (postId: number, body: string) =>
    request<Comment>(`/api/posts/${postId}/comments`, { method: 'POST', body: json({ body }) }),
  deleteComment: (postId: number, commentId: number) =>
    request<void>(`/api/posts/${postId}/comments/${commentId}`, { method: 'DELETE' }),
}

/** 1ページあたりの件数（バックエンドと合わせる） */
export const PAGE_SIZE = 20
