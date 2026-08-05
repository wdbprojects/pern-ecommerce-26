"use client";

import { ChangeEvent, useCallback, useState } from "react";
import Image from "next/image";
import { zodResolver } from "@hookform/resolvers/zod";
import { productSchema, ProductSchemaType } from "@/config/schemas";
import { Controller, useForm } from "react-hook-form";
import { IAdminProduct, ICreateProduct } from "@/config/types";
import { FileRejection, useDropzone } from "react-dropzone";
import { cn } from "@/lib/utils";
import { uploadImageToImageKit } from "@/lib/image-kit-upload";

import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldTitle,
} from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { HardDriveUpload } from "lucide-react";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupText,
  InputGroupTextarea,
} from "@/components/ui/input-group";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import { apiFetch } from "@/lib/api";

const CreateUpdateProductForm = ({
  formKey,
  initial,
  saving,
  error,
  onCancel,
  onSubmit,
  modalOpen,
  setModalOpen,
  products,
  categories,
}: {
  formKey: string | null;
  initial: { id: string } | null;
  saving: boolean;
  error: boolean;
  onCancel: () => void;
  onSubmit: (data: ICreateProduct) => void;
  modalOpen: boolean;
  setModalOpen: (open: boolean) => void;
  products: IAdminProduct[];
  categories: string[];
}) => {
  const [preview, setPreview] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [imageUrl, setImageUrl] = useState<string>("");
  const [imageKitFileId, setImageKitFileId] = useState<string>("");
  const [uploadingImage, setUploadingImage] = useState<boolean>(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [imageKitAuth, setImageKitAuth] = useState({});
  const [progress, setProgress] = useState(0);

  const form = useForm<ProductSchemaType>({
    resolver: zodResolver(productSchema),
    defaultValues: {
      name: "",
      slug: "",
      category: "",
      description: "",
      priceCents: undefined,
      currency: "usd",
      // imageUrl: "",
      imageFile: undefined,
      active: true,
    },
    // mode: "onChange",
  });
  const {
    handleSubmit,
    control,
    reset,
    setValue,
    formState: { isValid, isSubmitting },
  } = form;

  /* REACT-DROPZONE */
  /*   const onDrop2 = useCallback(
    async (acceptedFiles: File[]) => {
      try {
        const fileAdded = acceptedFiles[0];
        console.log({ fileAdded });

        setFile(fileAdded);
        setPreview(URL.createObjectURL(fileAdded));

        const { url, fileId } = await uploadImageToImageKit(fileAdded, {
          fileName: `product-${Date.now()}-${fileAdded.name}`,
        });

        setImageUrl(url);
        setImageKitFileId(fileId);
        setValue("imageFile", fileAdded);
        // console.log("imageFile", fileAdded);
      } catch (err) {
        console.error("Upload failed from onDrop`", err);
        toast.error("Failed to upload image");
      }
    },
    [setValue],
  ); */

  const onDrop = useCallback(async (acceptedFiles: File[]) => {
    const fileAdded = acceptedFiles[0];
    setPreview(URL.createObjectURL(fileAdded));
    console.log(fileAdded);

    const auth = await apiFetch("/api/admin/imagekit/auth", {
      method: "GET",
    });
    setImageKitAuth(auth);
  }, []);

  const onSubmitForm = async (data: ProductSchemaType) => {
    try {
      const body = {
        slug: data.slug,
        name: data.name.trim(),
        category: data.category || "General",
        description: data.description.trim(),
        priceCents: data.priceCents ? Math.round(data.priceCents * 100) : 0,
        currency: data.currency || "usd",
        imageUrl: imageUrl || null,
        imageKitFileId: imageKitFileId || null,
      };
      console.log("Submitting product with: ", body);

      // call the actual onSubmit prop with the data
      // onSubmit(body)

      // reset form
      reset();
      setPreview(null);
      setFile(null);
      setImageUrl("");
      setImageKitFileId("");
      // setModalOpen(false);
    } catch (err) {
      console.error("Error submitting form!!", err);
      toast.error("Failed to create product!!");
    }
  };

  const onDropRejected = useCallback((fileRejection: FileRejection[]) => {
    if (fileRejection.length > 0) {
      const tooManyFiles = fileRejection.find((item) => {
        return item.errors[0].code === "too-many-files";
      });
      const invalidFile = fileRejection.find((item) => {
        return item.errors[0].code === "file-invalid-type";
      });
      const tooLarge = fileRejection.find((item) => {
        return item.errors[0].code === "file-too-large";
      });
      if (tooManyFiles) toast.error("You can only upload 5 files at a time");
      if (invalidFile) toast.error("Only images allowed (.jpg, .png)");
      if (tooLarge) toast.error("Image should be maximun 5MB");
    }
  }, []);

  const { getRootProps, getInputProps, isDragActive, open } = useDropzone({
    onDrop: onDrop,
    onDropRejected: onDropRejected,
    maxFiles: 1,
    maxSize: 1024 * 1024 * 5,
    accept: {
      "image/*": [".jpg", ".png", ".jpeg"],
      // "application/pdf": [".pdf"],
      // "video/*": [".mp4", ".mov", ".avi", ".webm", ".wmv"],
    },
    noClick: true,
  });

  const handleReset = () => {
    reset();
    setPreview(null);
    setFile(null);
  };

  // handle manual file selection
  const handleFileSelect = (event: ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (files && files.length > 0) {
      const selectedFile = files[0];
      setPreview(URL.createObjectURL(selectedFile));
      setFile(selectedFile);
      setValue("imageFile", selectedFile);
    }
  };

  // console.log({ preview });
  // console.log({ imageKitFileId });
  // console.log({ imageUrl });
  console.log(imageKitAuth);

  return (
    <Dialog open={modalOpen} onOpenChange={setModalOpen}>
      <DialogTrigger
        render={<Button variant="default">Create Product</Button>}
      />
      <DialogContent className="p-4 sm:max-w-md">
        <form id="product-admin" onSubmit={handleSubmit(onSubmitForm)}>
          <DialogHeader className="mb-2 gap-0.5">
            <DialogTitle>Create Product</DialogTitle>
            <DialogDescription>
              Add all required values to create your products
            </DialogDescription>
          </DialogHeader>
          <FieldGroup className="gap-1 space-y-2">
            {/* NAME */}
            <Controller
              name="name"
              control={control}
              render={({ field, fieldState }) => {
                return (
                  <Field data-invalid={fieldState.invalid} className="gap-1">
                    <FieldLabel htmlFor="name-product-admin">Name</FieldLabel>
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
                  <Field className="gap-1">
                    <FieldLabel data-invalid={fieldState.invalid}>
                      Slug
                    </FieldLabel>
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
                    orientation="responsive"
                    data-invalid={fieldState.invalid}
                    className="gap-1"
                  >
                    <FieldContent>
                      <FieldLabel
                        data-invalid={fieldState.invalid}
                        htmlFor="select-customer"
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
                        {categories?.map((cat) => {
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
                  <Field data-invalid={fieldState.invalid} className="gap-1">
                    <FieldLabel htmlFor={"description-product-admin"}>
                      Description
                    </FieldLabel>
                    <InputGroup>
                      <InputGroupTextarea
                        {...field}
                        id="description-product-admin"
                        placeholder="I'm having an issue with the login button on mobile."
                        rows={6}
                        className="min-h-16 resize-none"
                        aria-invalid={fieldState.invalid}
                      />
                      <InputGroupAddon align="block-end">
                        <InputGroupText className="tabular-nums">
                          {field.value.length}/100 characters
                        </InputGroupText>
                      </InputGroupAddon>
                    </InputGroup>
                    {fieldState.invalid && (
                      <FieldError errors={[fieldState.error]} />
                    )}
                  </Field>
                );
              }}
            />
          </FieldGroup>
          {/* PRICE & CURRENCY */}
          <FieldGroup className="@container/field-group mt-2 flex flex-row gap-6">
            <Field className="flex-2">
              <Controller
                name="priceCents"
                control={form.control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid} className="gap-1">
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
                    />
                    {fieldState.invalid && (
                      <FieldError errors={[fieldState.error]} />
                    )}
                  </Field>
                )}
              />
            </Field>
            <Field className="flex-1">
              <Controller
                name="currency"
                control={form.control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid} className="gap-1">
                    <FieldLabel htmlFor="currency-product-admin">
                      Currency
                    </FieldLabel>
                    <Input
                      {...field}
                      type="text"
                      id="currency-product-admin"
                      aria-invalid={fieldState.invalid}
                      autoComplete="off"
                      disabled={true}
                    />

                    {fieldState.invalid && (
                      <FieldError errors={[fieldState.error]} />
                    )}
                  </Field>
                )}
              />
            </Field>
          </FieldGroup>

          {/* PRICE & CURRENCY */}
          <FieldGroup className="@container/field-group mt-2 flex flex-row gap-6">
            <Field className="flex-2">
              <Controller
                name="priceCents"
                control={form.control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid} className="gap-1">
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
                    />
                    {fieldState.invalid && (
                      <FieldError errors={[fieldState.error]} />
                    )}
                  </Field>
                )}
              />
            </Field>
            <Field className="flex-1">
              <Controller
                name="currency"
                control={form.control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid} className="gap-1">
                    <FieldLabel htmlFor="currency-product-admin">
                      Currency
                    </FieldLabel>
                    <Input
                      {...field}
                      type="text"
                      id="currency-product-admin"
                      aria-invalid={fieldState.invalid}
                      autoComplete="off"
                      disabled={true}
                    />

                    {fieldState.invalid && (
                      <FieldError errors={[fieldState.error]} />
                    )}
                  </Field>
                )}
              />
            </Field>
          </FieldGroup>

          {/* UPLOAD PICTURE & ACTIVE*/}
          <FieldGroup className="mt-2">
            {/* UPLOAD PICTURE */}
            <Controller
              name="imageFile"
              control={control}
              render={({ field, fieldState }) => {
                return (
                  <Field data-invalid={fieldState.invalid} className="gap-1">
                    <FieldLabel htmlFor="image-product-admin">Image</FieldLabel>
                    <div
                      {...getRootProps()}
                      className="relative h-40 w-full border-2 border-dashed p-0 ring-0 transition-colors duration-200 ease-in-out"
                      onClick={(event) => {
                        event.stopPropagation();
                        open();
                      }}
                    >
                      <div
                        className={cn(
                          "flex h-full flex-col items-center justify-center p-0",
                          isDragActive
                            ? "border-primary bg-primary/10 border-solid"
                            : "border-border hover:border-primary",
                        )}
                      >
                        <Input
                          {...getInputProps()}
                          id="image-product-admin"
                          onChange={handleFileSelect}
                          className="hidden"
                        />
                        {!fieldState.invalid && (
                          <FieldError errors={[fieldState.error]} />
                        )}
                        {!preview ? (
                          isDragActive ? (
                            <p>Drop files here...</p>
                          ) : (
                            <div className="flex h-full w-full flex-col items-center justify-center gap-4 gap-y-3">
                              <p className="text-muted-foreground text-sm">
                                Drag and drop some files here, or click to
                                select files
                              </p>
                              <Button
                                size="sm"
                                className="text-xs"
                                type="button"
                                onClick={(event) => {
                                  event.stopPropagation();
                                  open();
                                }}
                              >
                                Select Files
                              </Button>
                            </div>
                          )
                        ) : (
                          <div className="space-y-2">
                            <Image
                              src={preview}
                              alt="Preview"
                              width="200"
                              height="200"
                              className="mx-auto size-auto max-h-28 rounded object-cover"
                            />
                            <p className="text-xs">{file?.name}</p>
                          </div>
                        )}
                      </div>
                    </div>
                  </Field>
                );
              }}
            />
            {/* ACTIVE */}
            <Controller
              name="active"
              control={control}
              render={({ field, fieldState }) => {
                return (
                  <Field data-invalid={fieldState.invalid} className="gap-1">
                    <FieldContent>
                      <FieldLabel htmlFor={"active-product-admin"}>
                        <Field
                          orientation="horizontal"
                          data-invalid={fieldState.invalid}
                          className="flex items-start justify-between"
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

          {/* ACTIONS & BUTTONS */}
          <DialogFooter className="mt-6 flex items-center justify-between gap-3">
            <Button
              variant="secondary"
              className="flex-1"
              type="button"
              onClick={handleReset}
            >
              Reset
            </Button>
            <DialogClose
              render={
                <Button variant="outline" className="flex-1">
                  Cancel
                </Button>
              }
            />
            <DialogClose
              render={
                <Button
                  type="submit"
                  form="product-admin"
                  disabled={!isValid || isSubmitting}
                  className="flex-1"
                >
                  {isSubmitting ? (
                    <div className="flex items-center justify-center gap-2">
                      <Spinner />
                      <span>Saving...</span>
                    </div>
                  ) : (
                    <div className="flex items-center justify-center gap-2">
                      <HardDriveUpload />
                      <span>Save changes</span>
                    </div>
                  )}
                </Button>
              }
            />
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default CreateUpdateProductForm;

// const { url, fileId } = await uploadImageToImageKit(
//         fileAdded,
//         "DjRKvd0Y9QYQzVkrPPjF3BLcSJbHDilq",
//         {
//           fileName: `product-${Date.now()}-randomName`,
//         },
//       );
//       setImageUrl(url);
