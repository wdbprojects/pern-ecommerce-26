"use client";

import {
  ChangeEvent,
  startTransition,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import Image from "next/image";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  productSchema,
  ProductSchemaType,
  uploadTestSchema,
  UploadTestSchemaType,
} from "@/config/schemas";
import { Controller, useForm } from "react-hook-form";
import { FileRejection, useDropzone } from "react-dropzone";
import {
  ImageKitAbortError,
  ImageKitInvalidRequestError,
  ImageKitServerError,
  ImageKitUploadNetworkError,
  upload,
} from "@imagekit/next";
import { cn } from "@/lib/utils";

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
import { HardDriveUpload, OctagonX, Pencil } from "lucide-react";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupText,
  InputGroupTextarea,
} from "@/components/ui/input-group";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import { apiFetch } from "@/lib/api";
import {
  Progress,
  ProgressLabel,
  ProgressValue,
} from "@/components/ui/progress";
import { IAdminProduct, ICreateProduct } from "@/config/types";
import { useAdminProduct } from "@/hooks/use-admin-product";

const CreateUpdateProductForm = ({
  initial,
  saving,
  error,
  onCancel,
  onSubmit,

  modalOpen,
  setModalOpen,
  categories,
}: {
  initial: IAdminProduct | null;
  saving: boolean;
  error: boolean;
  onCancel: () => void;
  onSubmit: (data: ICreateProduct) => void;

  modalOpen: boolean;
  setModalOpen: (open: boolean) => void;
  categories: string[];
}) => {
  const [preview, setPreview] = useState<string | null>(null);
  const [imageUrl, setImageUrl] = useState<string | undefined>("");
  const [imageKitFileId, setImageKitFileId] = useState<string | undefined>("");
  const [progress, setProgress] = useState(0);

  // track if we're in the middle of an image upload
  const isUploadingRef = useRef(false);

  // track the initial product tp prevent re-initialization
  const initialRef = useRef<IAdminProduct | null>(null);

  const { deleteImageMutation } = useAdminProduct();

  const abortController = new AbortController();

  const form = useForm<ProductSchemaType>({
    resolver: zodResolver(productSchema),
    defaultValues: {
      name: "",
      slug: "",
      category: "General",
      description: "",
      priceCents: undefined,
      currency: "usd",
      imageFile: undefined,
      active: true,
    },
    mode: "onChange",
  });

  const authenticator = async () => {
    try {
      const data = await apiFetch("/api/admin/imagekit/auth", {
        method: "GET",
      });

      const { signature, expire, token, publicKey } = data;
      return {
        signature: signature,
        expire: expire,
        token: token,
        publicKey: publicKey,
      };
    } catch (err) {
      console.error("Authentication error: ", err);
      throw new Error("Authentication request failed");
    }
  };

  const {
    handleSubmit,
    control,
    reset,
    formState: { isValid, isSubmitting },
  } = form;

  useEffect(() => {
    // only initialize if we are not in the middle of an upload
    if (isUploadingRef.current) {
      return;
    }

    // only initialize if the initial product has actually changed
    if (initial !== initialRef.current) {
      initialRef.current = initial;
      startTransition(() => {
        if (initial) {
          reset({
            name: initial.name,
            slug: initial.slug,
            category: initial.category,
            description: initial.description,
            priceCents: initial.priceCents / 100,
            currency: initial.currency,
            imageFile: undefined,
            active: initial.active,
          });
          setPreview(initial.imageUrl || null);
          setImageUrl(initial.imageUrl);
          setImageKitFileId(initial.imageKitFileId || "");
        } else {
          reset({
            name: "",
            slug: "",
            category: "General",
            description: "",
            priceCents: undefined,
            currency: "usd",
            imageFile: undefined,
            active: true,
          });
          setPreview(null);
          setImageUrl("");
          setImageKitFileId("");
          setProgress(0);
        }
      });
    }
  }, [initial, reset]);

  const onDrop = useCallback(
    async (acceptedFiles: File[]) => {
      // set uploading flag to prevent form resets
      isUploadingRef.current = true;

      const fileAdded = acceptedFiles[0];

      setPreview(URL.createObjectURL(fileAdded));

      // retrieve authentication
      let authParams;
      try {
        authParams = await authenticator();
      } catch (authErr) {
        console.error("Failed to authenticate for upload: ", authErr);
        return;
      }

      const { signature, expire, token, publicKey } = authParams;

      const safeName =
        fileAdded?.name.replace(/[^\w.-]/g, "_").slice(0, 200) ||
        `upload-${Date.now()}.jpg`;

      try {
        const uploadResponse = await upload({
          expire: expire,
          token: token,
          signature: signature,
          publicKey: publicKey,
          file: fileAdded,
          fileName: safeName,
          onProgress: (event) => {
            setProgress((event.loaded / event.total) * 100);
          },
          abortSignal: abortController.signal,
        });
        setImageUrl(uploadResponse?.url);
        setImageKitFileId(uploadResponse?.fileId);
        setProgress(100);
      } catch (err) {
        if (err instanceof ImageKitAbortError) {
          console.error("Upload aborted: ", err.reason);
        } else if (err instanceof ImageKitInvalidRequestError) {
          console.error("Invalid request", err.message);
        } else if (err instanceof ImageKitUploadNetworkError) {
          console.error("Network error: ", err.message);
        } else if (err instanceof ImageKitServerError) {
          console.error("Server error: ", err.message);
        } else {
          console.error("Upload error: ", err);
        }
        setPreview(null);
        toast("Failed to upload image");
      } finally {
        // clear uploading flag when done
        isUploadingRef.current = false;
      }
    },
    [abortController.signal],
  );

  const onSubmitForm = async (data: ProductSchemaType) => {
    try {
      // validate that we have an image URL for new products
      if (!initial && !imageUrl) {
        toast.error("Please upload an image for the product");
        return;
      }

      const body: ICreateProduct = {
        slug: data.slug,
        name: data.name.trim(),
        category: data.category || "General",
        description: data.description.trim(),
        priceCents: data.priceCents ? Math.round(data.priceCents * 100) : 0,
        currency: data.currency || "usd",
        imageUrl: imageUrl,
        imageKitFileId: imageKitFileId,
        active: data.active,
      };
      if (initial) {
        const patch: ICreateProduct = {};
        if (body.name !== initial.name) patch.name = body.name;
        if (body.category !== (initial.category ?? "General"))
          patch.category = body.category;
        if (body.slug !== initial.slug) patch.slug = body.slug;
        if (body.description !== initial.description)
          patch.description = body.description;
        if (body.priceCents !== initial.priceCents)
          patch.priceCents = body.priceCents;
        if (body.currency !== initial.currency) patch.currency = body.currency;
        if ((body.imageUrl ?? "") !== (initial.imageUrl ?? ""))
          patch.imageUrl = body.imageUrl;
        if (
          (body.imageKitFileId ?? null) !== (initial.imageKitFileId ?? null)
        ) {
          patch.imageKitFileId = body.imageKitFileId;
        }
        if (body.active !== initial.active) patch.active = body.active;

        // check if there are any fields to update
        if (Object.keys(patch).length === 0) {
          toast.info("No changes to save");
          return;
        }

        onSubmit(patch);
      } else {
        onSubmit(body);
      }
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
    if (initial) {
      reset({
        name: initial.name,
        slug: initial.slug,
        category: initial.category || "General",
        description: initial.description || "",
        priceCents: initial.priceCents / 100,
        currency: initial.currency || "usd",
        imageFile: undefined,
        active: initial.active ?? true,
      });
      setPreview(initial.imageUrl || null);
      setImageUrl(initial.imageUrl || "");
      setImageKitFileId(initial.imageKitFileId || "");
    } else {
      reset({
        name: "",
        slug: "",
        category: "General",
        description: "",
        priceCents: undefined,
        currency: "usd",
        imageFile: undefined,
        active: true,
      });
      setPreview(null);
      setImageUrl("");
      setImageKitFileId("");
      setProgress(0);
    }
  };

  // handle manual file selection
  const handleFileSelect = (event: ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (files && files.length > 0) {
      const selectedFile = files[0];
      setPreview(URL.createObjectURL(selectedFile));
      // setValue("imageFile", selectedFile);
    }
  };

  const handleImageDelete = () => {
    deleteImageMutation.mutate({ productId: initial?.id as string });
  };

  return (
    <Dialog open={modalOpen} onOpenChange={setModalOpen}>
      <DialogTrigger
        render={
          initial ? (
            <Button variant="outline" size="icon">
              <Pencil />
            </Button>
          ) : (
            <Button variant="default">Create Product</Button>
          )
        }
      />
      <DialogContent className="p-4 sm:max-w-md">
        <form id="product-admin" onSubmit={handleSubmit(onSubmitForm)}>
          <DialogHeader className="mb-2 gap-0.5">
            <DialogTitle>{initial ? "Edit " : "Create "} Product</DialogTitle>
            <DialogDescription>
              Add all required values to create your products
            </DialogDescription>
          </DialogHeader>

          {/* NAME, SLUG, CATEGORY, DESCRIPTION */}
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
                        // aria-invalid={fieldState.invalid}
                      />
                      <InputGroupAddon align="block-end">
                        <InputGroupText className="tabular-nums">
                          {field.value?.length || 0}/100 characters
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

          {/* UPLOAD PICTURE & ACTIVE*/}
          <FieldGroup className="relative mt-2">
            {/* UPLOAD PICTURE */}
            <Button
              variant="destructive"
              size="icon"
              className="absolute top-8 right-1 z-1000 cursor-pointer"
              onClick={handleImageDelete}
            >
              <OctagonX />
            </Button>
            <Controller
              name="imageFile"
              control={control}
              render={({ field, fieldState }) => {
                return (
                  <Field data-invalid={fieldState.invalid} className="">
                    <div className="g-2 flex items-center justify-between">
                      <FieldLabel
                        htmlFor="image-product-admin"
                        className="flex-1"
                      >
                        Image
                      </FieldLabel>
                    </div>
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
                          "relative flex h-full flex-col items-center justify-center p-0",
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
                          <div className="gap-0 space-y-0">
                            <Image
                              src={preview}
                              alt="Preview"
                              width="200"
                              height="200"
                              className="mx-auto size-auto max-h-28 rounded object-cover"
                            />
                            {/* <p className="text-xs">{file?.name}</p> */}
                            <div className="py-1">
                              <Progress
                                value={progress}
                                className={cn(
                                  "w-full max-w-sm gap-1",
                                  progress < 100 && "[&>div>div]:bg-orange-500",
                                )}
                              >
                                <ProgressLabel>
                                  {progress < 100
                                    ? "Uploading..."
                                    : "Upload completed"}
                                </ProgressLabel>
                                <ProgressValue />
                              </Progress>
                            </div>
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
