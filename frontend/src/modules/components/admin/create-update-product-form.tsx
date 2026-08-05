"use client";

import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { useAdminProduct } from "@/hooks/use-admin-product";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldTitle,
} from "@/components/ui/field";
import { HardDriveUpload } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { ICreateProduct } from "@/config/types";
import { routes } from "@/config/routes";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Spinner } from "@/components/ui/spinner";

/* SCHEMA */
export const productCreate = z.object({
  id: z.string(),
  name: z.string(),
  slug: z.string(),
  category: z.string(),
  description: z.string(),
  priceCents: z
    .number()
    .min(1, { message: "Price must be at least 1 cent" })
    .optional()
    .refine((val) => val === undefined || val > 0, {
      message: "price must be greater than 0",
    }),
  currency: z.string(),
  imageUrl: z
    .union([z.string().url(), z.literal("")])
    .optional()
    .nullable(),
  imageKitFileId: z.union([z.string(), z.literal(""), z.null()]).optional(),
  active: z.boolean(),
});
export type ProductCreateType = z.infer<typeof productCreate>;

export const productPatch = productCreate.partial();
export type ProductPatchType = z.infer<typeof productPatch>;

const CreateUpdateProductForm = ({
  product,
}: {
  product?: ProductCreateType;
}) => {
  const [submitError, setSubmitError] = useState<string | null>(null);
  const { categories, createMutation, updateMutation } = useAdminProduct();
  const router = useRouter();

  const form = useForm<ProductCreateType>({
    resolver: zodResolver(productCreate),
    defaultValues: {
      id: "",
      name: "",
      slug: "",
      category: "General",
      description: "",
      priceCents: undefined,
      currency: "usd",
      active: false,
    },
    mode: "onChange",
  });

  const {
    handleSubmit,
    control,
    reset,
    formState: { isValid, isSubmitting, isDirty },
    watch,
  } = form;

  const priceValue = watch("priceCents");

  // populate form when product prop changes
  useEffect(() => {
    if (product) {
      const defaultValues: ProductCreateType = {
        name: product?.name || "",
        slug: product?.slug || "",
        category: product?.category || "General",
        description: product?.description || "",
        priceCents: product?.priceCents ? product?.priceCents / 100 : 0,
        currency: product?.currency || "usd",
        active: product?.active || false,
        id: "",
      };
      reset(defaultValues);
    }
  }, [product, reset]);

  const onSubmitForm = async (data: ProductCreateType) => {
    setSubmitError(null);
    try {
      const body: ICreateProduct = {
        slug: data.slug,
        name: data.name.trim(),
        category: data.category || "General",
        description: data.description.trim(),
        priceCents: data.priceCents ? Math.round(data.priceCents * 100) : 0,
        currency: data.currency || "usd",
        active: data.active,
      };

      let result;

      if (product && product.id) {
        const patch: ProductPatchType = {};
        if (body.name !== product.name) patch.name = body.name;
        if (body.category !== (product.category ?? "General"))
          patch.category = body.category;
        if (body.description !== product.description)
          patch.description = body.description;
        if (body.priceCents !== Number(product.priceCents))
          patch.priceCents = body.priceCents;
        if (body.currency !== product.currency) patch.currency = body.currency;
        if (body.active !== product.active) patch.active = body.active;

        result = await updateMutation.mutateAsync({
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          body: patch as any,
          id: product?.id,
        });
        toast.success("Product updated successfully");
      } else {
        result = await createMutation.mutateAsync({ body: body });
        toast.success("Product created successfully");
      }
      // reset form with fresh data
      reset({ ...data, id: result?.id || data.id });
      router.push(routes.admin);
    } catch (err) {
      console.error(err instanceof Error ? err.message : "An error ocurred");
      toast.error("Failed to save product. Please try again.");
    }
  };

  const handleReset = () => {
    if (product) {
      reset(product);
    } else {
      reset({
        id: "",
        name: "",
        slug: "",
        category: "General",
        description: "",
        priceCents: undefined,
        currency: "usd",
        active: false,
      });
    }
  };

  // helper to determine button text and state
  const getButtonState = () => {
    const isEdit = !!product?.id;
    const actionText = isEdit ? "Update" : "Create";
    if (isSubmitting) {
      return { text: `${actionText}ing...`, disabled: true, icon: <Spinner /> };
    }
    return {
      text: `${actionText} Product`,
      disabled: !isValid || !isDirty,
      icon: <HardDriveUpload className="size-4" />,
    };
  };

  const buttonState = getButtonState();

  return (
    <Card className="rounded-md sm:max-w-lg">
      <div>
        <form id="create-update-product" onSubmit={handleSubmit(onSubmitForm)}>
          <CardContent className="px-6">
            {/* NAME, SLUG, CATEGORY, DESCRIPTION */}
            <FieldGroup className="gap-1 space-y-2">
              {/* NAME */}
              <Controller
                name="name"
                control={control}
                render={({ field, fieldState }) => {
                  return (
                    <Field data-invalid={fieldState.invalid} className="gap-1">
                      <FieldLabel htmlFor="name-product-admin">
                        Product Name
                      </FieldLabel>
                      <Input
                        {...field}
                        id="name-product-admin"
                        aria-invalid={fieldState.invalid}
                        placeholder="Product Name"
                        autoComplete="off"
                      />
                      {fieldState.invalid && (
                        <FieldError errors={[fieldState.error]} />
                      )}
                    </Field>
                  );
                }}
              />

              {/* SLUG */}
              <Controller
                name="slug"
                control={control}
                render={({ field, fieldState }) => {
                  return (
                    <Field data-invalid={fieldState.invalid} className="gap-1">
                      <FieldLabel htmlFor="slug-product-admin">Slug</FieldLabel>
                      <Input
                        {...field}
                        id="slug-product-admin"
                        aria-invalid={fieldState.invalid}
                        placeholder="Product Slug"
                        autoComplete="off"
                      />
                      {fieldState.invalid && (
                        <FieldError errors={[fieldState.error]} />
                      )}
                    </Field>
                  );
                }}
              />

              {/* CATEGORY */}
              <Controller
                name="category"
                control={control}
                render={({ field, fieldState }) => {
                  return (
                    <Field
                      orientation="vertical"
                      data-invalid={fieldState.invalid}
                      className="gap-1"
                    >
                      <FieldContent>
                        <FieldLabel
                          htmlFor="select-category"
                          data-invalid={fieldState.invalid}
                        >
                          Choose a category
                        </FieldLabel>
                        {fieldState.invalid && (
                          <FieldError errors={[fieldState.error]} />
                        )}
                      </FieldContent>
                      <Select
                        name={field.name}
                        value={field.value}
                        onValueChange={field.onChange}
                      >
                        <SelectTrigger
                          id="select-category"
                          aria-invalid={fieldState.invalid}
                          className="min-w-30"
                        >
                          <SelectValue placeholder="Select a category" />
                        </SelectTrigger>
                        <SelectContent>
                          {categories?.map((cat: string) => {
                            return (
                              <SelectItem key={cat} value={cat}>
                                {cat}
                              </SelectItem>
                            );
                          })}
                        </SelectContent>
                      </Select>
                    </Field>
                  );
                }}
              />

              {/* DESCRIPTION */}
              <Controller
                name="description"
                control={control}
                render={({ field, fieldState }) => {
                  return (
                    <Field>
                      <FieldLabel>Product Description</FieldLabel>
                      <Textarea
                        {...field}
                        placeholder="Enter your product description"
                        autoComplete="off"
                      />
                      {fieldState.invalid && (
                        <FieldError errors={[fieldState.error]} />
                      )}
                    </Field>
                  );
                }}
              />

              {/* PRICE & CURRENCY */}
              <FieldGroup className="mt-0 flex flex-row gap-0 space-y-4">
                <Field className="flex-2">
                  <Controller
                    name="priceCents"
                    control={control}
                    render={({ field, fieldState }) => {
                      return (
                        <Field
                          data-invalid={fieldState.invalid}
                          className="gap-1"
                        >
                          <FieldLabel htmlFor="priceCents-product-admin">
                            Price (USD)
                          </FieldLabel>
                          <Input
                            {...field}
                            type="number"
                            id="priceCents-product-admin"
                            aria-invalid={fieldState.invalid}
                            autoComplete="off"
                            placeholder="1 cent or more (0.01)"
                            className="flex-2"
                            value={field.value ?? ""}
                            onChange={(event) => {
                              const value = event.target.value;
                              if (value === "") {
                                field.onChange(undefined);
                              } else {
                                const numValue = parseFloat(value);
                                field.onChange(
                                  isNaN(numValue) ? undefined : numValue,
                                );
                              }
                            }}
                            // step="0.01"
                            // min="0.01"
                          />
                          {fieldState.invalid && (
                            <FieldError errors={[fieldState.error]} />
                          )}
                        </Field>
                      );
                    }}
                  />
                </Field>
                <Field className="flex-1">
                  <Controller
                    name="currency"
                    control={control}
                    render={({ field, fieldState }) => {
                      return (
                        <Field
                          data-invalid={fieldState.invalid}
                          className="gap-1"
                        >
                          <FieldLabel htmlFor="currency-product-admin">
                            Currency
                          </FieldLabel>
                          <Input
                            {...field}
                            type="text"
                            id="currency-product-admin"
                            disabled={true}
                            aria-invalid={fieldState.invalid}
                            autoComplete="off"
                          />
                          {fieldState.invalid && (
                            <FieldError errors={[fieldState.error]} />
                          )}
                        </Field>
                      );
                    }}
                  />
                </Field>
              </FieldGroup>
            </FieldGroup>

            {/* IMAGE UPLOAD & ACTIVE */}
            <FieldGroup className="relative mt-2">
              {/* ACTIVE */}
              <Controller
                name="active"
                control={control}
                render={({ field, fieldState }) => {
                  return (
                    <Field data-invalid={fieldState.invalid} className="gap-1">
                      <FieldContent>
                        <FieldLabel htmlFor="active-product-admin">
                          <Field
                            orientation="horizontal"
                            data-invalid={fieldState.invalid}
                            className="flex items-center justify-between"
                          >
                            <div className="flex flex-col">
                              <FieldTitle>Product Active</FieldTitle>
                              <FieldDescription>
                                Active products are shown in the store
                              </FieldDescription>
                              {fieldState.invalid && (
                                <FieldError errors={[fieldState.error]} />
                              )}
                            </div>
                            <Switch
                              id="active-product-admin"
                              className="cursor-pointer"
                              name={field.name}
                              checked={field.value}
                              onCheckedChange={field.onChange}
                              aria-invalid={fieldState.invalid}
                            />
                          </Field>
                        </FieldLabel>
                      </FieldContent>
                    </Field>
                  );
                }}
              />
            </FieldGroup>
          </CardContent>

          {/* ACTION BUTTONS */}
          <CardFooter className="mt-6 flex w-full items-center justify-between gap-4 rounded-b-md px-6 py-4">
            <Button
              variant="secondary"
              size="sm"
              className="flex-1"
              onClick={handleReset}
              disabled={isSubmitting || !isDirty}
            >
              Reset
            </Button>
            <Button
              size="sm"
              type="submit"
              form="create-update-product"
              className="flex flex-1 items-center justify-center gap-2"
              disabled={buttonState.disabled}
            >
              {buttonState.icon}
              <span>{buttonState.text}</span>
            </Button>
          </CardFooter>
        </form>
      </div>
    </Card>
  );
};

export default CreateUpdateProductForm;
