export const formatBytes = (bytes: number): string => {
  const MB = 1024 ** 2;
  const GB = 1024 ** 3;

  if (bytes >= GB) return `${(bytes / GB).toFixed(1)} GB`;
  return `${Math.round(bytes / MB)} MB`;
};
