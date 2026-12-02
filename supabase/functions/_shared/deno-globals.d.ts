// Минимальные типы глобального Deno — ТОЛЬКО для проверки этих файлов обычным tsc из корня репозитория
// (корневой tsconfig включает **/*.ts). Deno этот файл не импортирует и использует свои настоящие типы.
declare namespace Deno {
  const env: { get(name: string): string | undefined };
  function serve(handler: (req: Request) => Response | Promise<Response>): unknown;
}
