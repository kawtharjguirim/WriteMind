import html2canvas from "html2canvas";
import jsPDF from "jspdf";
import TurndownService from "turndown";

function slugify(title: string): string {
  return (title || "untitled").replace(/[^a-z0-9]+/gi, "-").toLowerCase();
}

/** Convertit un texte brut (avec des paragraphes separes par une ligne
 * vide) en HTML simple, pour pouvoir reutiliser exportAsMarkdown /
 * exportAsPdf (qui attendent du HTML) avec du texte brut comme celui
 * renvoye par l'Humanizer. */
export function textToHtml(text: string): string {
  return text
    .split(/\n{2,}/)
    .map((para) => `<p>${para.replace(/\n/g, "<br>")}</p>`)
    .join("");
}

function downloadBlob(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportAsTxt(title: string, plainText: string) {
  const content = `${title}\n\n${plainText}`;
  downloadBlob(`${slugify(title)}.txt`, content, "text/plain;charset=utf-8");
}

export function exportAsMarkdown(title: string, html: string) {
  const turndown = new TurndownService({ headingStyle: "atx", codeBlockStyle: "fenced" });
  const body = turndown.turndown(html && html.trim() ? html : "<p></p>");
  const content = `# ${title}\n\n${body}\n`;
  downloadBlob(`${slugify(title)}.md`, content, "text/markdown;charset=utf-8");
}

function escapeHtml(text: string): string {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

export async function exportAsPdf(title: string, html: string): Promise<void> {
  // On rend le contenu dans un conteneur hors-ecran (meme classe .prose-editor
  // que l'editeur, pour un rendu identique), on le capture en image, puis on
  // decoupe cette image sur autant de pages A4 que necessaire.
  const container = document.createElement("div");
  container.style.position = "fixed";
  container.style.left = "-9999px";
  container.style.top = "0";
  container.style.width = "700px";
  container.style.padding = "48px";
  container.style.background = "#ffffff";
  container.className = "prose-editor";
  container.innerHTML =
    `<h1 style="font-family:Georgia,serif;font-size:28px;margin-bottom:20px;">${escapeHtml(title)}</h1>` +
    (html && html.trim() ? html : "<p></p>");
  document.body.appendChild(container);

  try {
    const canvas = await html2canvas(container, { scale: 2, backgroundColor: "#ffffff", useCORS: true });
    const imgData = canvas.toDataURL("image/png");

    const pdf = new jsPDF({ unit: "pt", format: "a4" });
    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const imgWidth = pageWidth;
    const imgHeight = (canvas.height * imgWidth) / canvas.width;

    let heightLeft = imgHeight;
    let position = 0;

    pdf.addImage(imgData, "PNG", 0, position, imgWidth, imgHeight);
    heightLeft -= pageHeight;

    while (heightLeft > 0) {
      position = heightLeft - imgHeight;
      pdf.addPage();
      pdf.addImage(imgData, "PNG", 0, position, imgWidth, imgHeight);
      heightLeft -= pageHeight;
    }

    pdf.save(`${slugify(title)}.pdf`);
  } finally {
    document.body.removeChild(container);
  }
}
