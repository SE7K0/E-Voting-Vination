import type { Metadata } from "next";
import { AdminApp } from "@/components/admin/AdminApp";

export const metadata: Metadata = {
  title: "Panel Admin — Vination 5 E-Voting",
  robots: { index: false, follow: false },
};

export default function AdminPage() {
  return <AdminApp />;
}
