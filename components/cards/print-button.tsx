"use client";

import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { T } from "@/lib/i18n/text";

export const PrintButton = () => <Button variant="outline" onClick={() => window.print()}><Printer aria-hidden /><T>Print or save as PDF</T></Button>;
