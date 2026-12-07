"use client";
import { useState } from "react";
import { FolderArchive, Loader2 } from "lucide-react";
import { buttonClass } from "@/components/ui";

/**
 * Builds the accountant package in the browser: the Excel file plus every photo and PDF, in one zip.
 * Done here rather than on the server so a year of photos never hits the server's response size limit.
 */
export function PackageButton({ exportBase, query }: { exportBase: string; query: string }) {
  const [state, setState] = useState<{ busy: boolean; text?: string; error?: string }>({ busy: false });
  const q = query ? `&${query}` : "";

  async function run() {
    setState({ busy: true, text: "Getting the list…" });
    try {
      const [{ default: JSZip }, listRes, xlsxRes] = await Promise.all([import("jszip"), fetch(`${exportBase}?format=files${q}`), fetch(`${exportBase}?format=xlsx${q}`)]);
      if (!listRes.ok || !xlsxRes.ok) throw new Error("Couldn't build the package. Try again.");
      const { name, files } = (await listRes.json()) as { name: string; files: { name: string; url: string }[] };
      const zip = new JSZip();
      const folder = name.replace(/\.zip$/, "");
      zip.file(`${folder}/Receipts.xlsx`, await xlsxRes.blob());
      let done = 0;
      // A few at a time: quick, without flooding a phone's connection.
      const queue = [...files];
      await Promise.all(
        Array.from({ length: 4 }, async () => {
          for (let f = queue.shift(); f; f = queue.shift()) {
            const res = await fetch(f.url);
            if (!res.ok) throw new Error(`Couldn't get ${f.name}.`);
            zip.file(`${folder}/Photos and PDFs/${f.name}`, await res.blob());
            setState({ busy: true, text: `Adding photos ${++done} of ${files.length}…` });
          }
        }),
      );
      setState({ busy: true, text: "Zipping…" });
      const blob = await zip.generateAsync({ type: "blob" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
      setState({ busy: false, text: `Downloaded: the Excel file and ${files.length} photo${files.length === 1 ? "" : "s"}.` });
    } catch (e) {
      setState({ busy: false, error: e instanceof Error ? e.message : "Something went wrong." });
    }
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <button type="button" onClick={run} disabled={state.busy} className={buttonClass("secondary", "sm")}>
        {state.busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <FolderArchive className="h-4 w-4" aria-hidden />}
        For your accountant (zip)
      </button>
      <span role="status" className={state.error ? "text-rose-700" : "text-muted"}>
        {state.error ?? state.text}
      </span>
    </span>
  );
}
