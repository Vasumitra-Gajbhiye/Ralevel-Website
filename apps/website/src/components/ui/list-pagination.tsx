"use client";

import { Button } from "@/components/ui/button";
import Link from "next/link";
import type { ReactNode } from "react";
import { PiCaretLeftBold, PiCaretRightBold } from "react-icons/pi";

type ListPaginationProps = {
  page: number;
  totalPages: number;
  onPageChange?: (page: number) => void;
  /** Makes them links, which a search engine can follow. */
  hrefFor?: (page: number) => string;
  className?: string;
};

export function ListPagination({
  page,
  totalPages,
  onPageChange,
  hrefFor,
  className,
}: ListPaginationProps) {
  if (totalPages <= 1) return null;

  const button = (to: number, label: ReactNode) => {
    const off = to < 1 || to > totalPages;
    const shared = { variant: "outline", size: "sm", onClick: () => onPageChange?.(to) } as const;
    return hrefFor && !off ? (
      <Button asChild {...shared}>
        <Link href={hrefFor(to)}>{label}</Link>
      </Button>
    ) : (
      <Button {...shared} disabled={off}>
        {label}
      </Button>
    );
  };

  return (
    <div
      className={`flex items-center justify-between gap-4 pt-4 ${className ?? ""}`}
    >
      <p className="text-sm text-muted-foreground">
        Page {page} of {totalPages}
      </p>
      <div className="flex items-center gap-2">
        {button(
          page - 1,
          <>
            <PiCaretLeftBold aria-hidden className="h-4 w-4" />
            Previous
          </>,
        )}
        {button(
          page + 1,
          <>
            Next
            <PiCaretRightBold aria-hidden className="h-4 w-4" />
          </>,
        )}
      </div>
    </div>
  );
}
