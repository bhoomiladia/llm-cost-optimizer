import { APP_DESCRIPTION, APP_NAME } from "@/lib/config";

export default function Home() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-16">
      <h1 className="text-3xl font-semibold">{APP_NAME}</h1>
      <p className="mt-4">{APP_DESCRIPTION} The calculator is being built.</p>
    </main>
  );
}
