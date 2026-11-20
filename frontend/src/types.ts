// バックエンド API のレスポンスの型

export type Species = 'DOG' | 'CAT' | 'OTHER'

export interface Me {
  id: number
  email: string
  displayName: string
}

export interface UserSummary {
  id: number
  displayName: string
}

/** 誕生日。年が不明な場合 year は null。 */
export interface Birthday {
  year: number | null
  month: number
  day: number
}

export interface Pet {
  id: number
  name: string
  species: Species
  bio: string | null
  avatarUrl: string | null
  owner: UserSummary
  /** 未登録、または非公開で自分のペットでない場合は null */
  birthday: Birthday | null
  birthdayPublic: boolean
  memorial: boolean
  followerCount: number
  postCount: number
  followedByMe: boolean
  mine: boolean
}

export interface PetSummary {
  id: number
  name: string
  species: Species
  avatarUrl: string | null
  memorial: boolean
}

export interface Post {
  id: number
  pet: PetSummary
  caption: string | null
  imageUrl: string
  createdAt: string
  likeCount: number
  likedByMe: boolean
  commentCount: number
  mine: boolean
}

export interface Comment {
  id: number
  user: UserSummary
  body: string
  createdAt: string
  mine: boolean
}

export interface PetInput {
  name: string
  species: Species
  bio: string
  birthYear: number | null
  birthMonth: number | null
  birthDay: number | null
  birthdayPublic: boolean
  memorial: boolean
}
