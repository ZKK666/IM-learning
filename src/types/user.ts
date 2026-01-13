export interface User {
  id: string;
  username: string;
  avatar?: string;
  nickname?: string;
  email?: string;
  status: UserStatus;
}

export enum UserStatus {
  ONLINE = 'online',
  OFFLINE = 'offline',
  AWAY = 'away',
  BUSY = 'busy',
}

// 认证相关
export interface TokenData {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;      // 秒数
  tokenType: string;
}

export interface LoginCredentials {
  username: string;
  password: string;
}

export interface LoginResponse {
  user: User;
  tokens: TokenData;
}
