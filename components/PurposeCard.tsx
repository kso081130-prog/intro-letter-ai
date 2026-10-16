import Link from "next/link";
import { Purpose } from "@/types";

interface PurposeCardProps {
  purpose: Purpose;
  title: string;
  description: string;
}

export function PurposeCard({ purpose, title, description }: PurposeCardProps) {
  return (
    <Link
      href={`/write/${purpose}`}
      className="block rounded-xl border border-gray-200 p-6 transition-colors hover:border-gray-400"
    >
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="mt-2 text-sm text-gray-600">{description}</p>
    </Link>
  );
}
