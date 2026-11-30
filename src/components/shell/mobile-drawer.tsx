"use client";

import { CloseIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { useUi } from "@/stores/ui";
import { SidebarContent } from "./sidebar";

export function MobileDrawer({ email }: { email: string }) {
  const open = useUi((s) => s.drawerOpen);
  const setOpen = useUi((s) => s.setDrawerOpen);

  return (
    <Modal open={open} onClose={() => setOpen(false)} label="Navigation" placement="left" className="lg:hidden">
      <Button
        variant="ghost"
        size="icon"
        aria-label="Close navigation"
        onClick={() => setOpen(false)}
        className="absolute right-2 top-2 z-10"
      >
        <CloseIcon />
      </Button>
      <SidebarContent email={email} />
    </Modal>
  );
}
