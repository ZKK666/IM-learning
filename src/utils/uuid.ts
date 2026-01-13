// 生成UUID v4
export function generateUUID(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

// 生成短ID（用于tabId等）
export function generateShortId(): string {
  return `${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}
