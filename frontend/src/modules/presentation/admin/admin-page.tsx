"use client";

import AdminProductForm from "@/modules/components/admin/admin-product-form";
import { useAdminProduct } from "@/hooks/use-admin-product";
import { useSession } from "@/hooks/use-session";
import { useRouter } from "next/navigation";
import { routes } from "@/config/routes";
import { useEffect } from "react";
import { Spinner } from "@/components/ui/spinner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ProductsTable } from "@/modules/components/admin/products-table";

const AdminPage = () => {
  const router = useRouter();
  const { session, isLoading } = useSession();
  const user = session?.user;

  const {
    modalOpen,
    setModalOpen,
    editing,
    setEditing,
    products,
    dataProductsLoading,
    saveMutation,
    deleteMutation,
  } = useAdminProduct();

  useEffect(() => {
    if (isLoading) return;
    if (!session || user?.role !== "admin") {
      router.push(routes.home);
    }
  }, [session, user, isLoading, router]);

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Spinner className="size-18" />
      </div>
    );
  }

  const handleDeleteProduct = (id: string) => {
    // deleteMutation.mutate(product.id)
    setModalOpen(false);
    toast.warning(`You deleted product number ${id}`);
  };

  return (
    <div className="space-y-4">
      <h2 className="text-2xl font-semibold">Admin Page</h2>
      <AdminProductForm />
      <div className="border-t pt-4">
        <AlertDialog open={modalOpen} onOpenChange={setModalOpen}>
          <AlertDialogTrigger render={<Button variant="destructive" />}>
            Delete Product
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>
                Are you sure you want to delete this product?
              </AlertDialogTitle>
              <AlertDialogDescription>
                This action cannot be undone. This will permanently delete the
                product from the servers.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter className="flex items-center justify-between gap-2">
              <AlertDialogCancel className="flex-1">Cancel</AlertDialogCancel>
              <AlertDialogAction
                variant="destructive"
                className="flex-1"
                onClick={() => {
                  handleDeleteProduct("123");
                }}
              >
                <Trash2 />
                <span>Delete Product</span>
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
      <div className="mt-4 border-t py-4">
        <ProductsTable />
      </div>
    </div>
  );
};

export default AdminPage;
