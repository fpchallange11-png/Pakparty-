let authToken: string | null = null;

export function setAuthToken(token: string | null) {
  authToken = token;
}

export function getAuthToken(): string | null {
  return authToken;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }
  const response = await fetch(path, { ...options, headers });
  const text = await response.text();
  let data: Record<string, unknown> = {};
  try {
    data = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    data = {};
  }
  if (!response.ok) {
    throw new Error(
      typeof data.error === 'string'
        ? data.error
        : `درخواست مکمل نہ ہو سکی (${response.status})`,
    );
  }
  return data as T;
}

export const ASSETS = {
  roomStage: '/src/assets/images/pak_party_room_stage_1797644664072.jpg',
  heroBanner: '/src/assets/images/pak_party_hero_banner_1797644663555.jpg',
  emblem: '/src/assets/images/pak_party_emblem_1797644664377.jpg',
  giftCrown: '/src/assets/images/pak_party_gift_crown_1797644664488.jpg',
  giftCar: '/src/assets/images/pak_party_gift_car_1797644665140.jpg',
} as const;
