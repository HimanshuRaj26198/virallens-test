import { DocumentList } from "./document-list";
import { UploadDropzone } from "./upload-dropzone";

export function DocumentsView() {
  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">Your documents</h1>
        <p className="mt-2 text-slate-600">
          Upload PDFs, then ask questions about them. Only you can see your files.
        </p>
      </div>
      <UploadDropzone />
      <DocumentList />
    </div>
  );
}
