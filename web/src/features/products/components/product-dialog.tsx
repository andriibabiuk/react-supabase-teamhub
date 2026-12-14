import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { Product } from '@/types/api';
import { getErrorMessage } from '@/lib/errors';
import { FormError } from '@/components/form/form-error';
import { FormField } from '@/components/form/form-field';
import { FormTextareaField } from '@/components/form/form-textarea-field';
import { Button } from '@/components/ui/button';
import {
	Dialog,
	DialogClose,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from '@/components/ui/dialog';
import { ProductImageField } from '@/features/products/components/product-image-field';
import { ProductStatusBadge } from '@/features/products/components/product-status-badge';
import {
	productFormSchema,
	type ProductFormValues,
} from '@/features/products/product-schemas';
import {
	canEditProduct,
	PRODUCT_READ_ONLY_REASONS,
} from '@/features/products/product-status';
import {
	useCreateProduct,
	useUpdateProduct,
} from '@/features/products/use-product-mutations';

const FORM_ID = 'product-form';
const DIALOG_CONTENT_CLASS =
	'max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg';

type ProductDialogProps = {
	open: boolean;
	product: Product | null;
	onOpenChange: (open: boolean) => void;
};

export function ProductDialog({
	open,
	product,
	onOpenChange,
}: ProductDialogProps) {
	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			{product && !canEditProduct(product.status) ? (
				<ProductDetailsContent product={product} />
			) : (
				<ProductFormContent
					product={product}
					onSaved={() => onOpenChange(false)}
				/>
			)}
		</Dialog>
	);
}

function ProductDetailsContent({ product }: { product: Product }) {
	return (
		<DialogContent className={DIALOG_CONTENT_CLASS}>
			<DialogHeader className='pr-8'>
				<DialogTitle className='leading-snug wrap-break-word'>
					{product.title}
				</DialogTitle>
				<DialogDescription>
					{PRODUCT_READ_ONLY_REASONS[product.status]}
				</DialogDescription>
			</DialogHeader>
			<div className='grid gap-4'>
				<div>
					<ProductStatusBadge status={product.status} />
				</div>
				{product.imageUrl && (
					<img
						src={product.imageUrl}
						alt='Product image'
						className='h-40 w-full rounded-lg border bg-muted object-contain'
					/>
				)}
				{product.description ? (
					<p className='text-sm whitespace-pre-wrap wrap-break-word'>
						{product.description}
					</p>
				) : (
					<p className='text-sm text-muted-foreground italic'>No description</p>
				)}
			</div>
			<DialogFooter showCloseButton />
		</DialogContent>
	);
}

type ProductFormContentProps = {
	product: Product | null;
	onSaved: () => void;
};

function ProductFormContent({ product, onSaved }: ProductFormContentProps) {
	const createProduct = useCreateProduct();
	const updateProduct = useUpdateProduct();
	const mutation = product ? updateProduct : createProduct;
	const isPending = mutation.isPending;
	const isEditing = product !== null;

	const {
		register,
		handleSubmit,
		setValue,
		control,
		formState: { errors },
	} = useForm<ProductFormValues>({
		resolver: zodResolver(productFormSchema),
		defaultValues: {
			title: product?.title ?? '',
			description: product?.description ?? '',
			imageFile: null,
			keepCurrentImage: Boolean(product?.imagePath),
		},
	});
	const imageFile = useWatch({ control, name: 'imageFile' });
	const keepCurrentImage = useWatch({ control, name: 'keepCurrentImage' });

	const handleSave = (values: ProductFormValues) => {
		if (product)
			updateProduct.mutate({ product, values }, { onSuccess: onSaved });
		else createProduct.mutate(values, { onSuccess: onSaved });
	};

	const handleImageSelect = (file: File) =>
		setValue('imageFile', file, { shouldValidate: true, shouldDirty: true });

	const handleImageRemove = () => {
		setValue('imageFile', null, { shouldValidate: true, shouldDirty: true });
		setValue('keepCurrentImage', false, { shouldDirty: true });
	};

	const blockWhilePending = (event: Event) => {
		if (isPending) event.preventDefault();
	};

	const submitLabel = isEditing ? 'Save changes' : 'Create product';
	const pendingLabel = isEditing ? 'Saving...' : 'Creating...';

	return (
		<DialogContent
			className={DIALOG_CONTENT_CLASS}
			showCloseButton={!isPending}
			onEscapeKeyDown={blockWhilePending}
			onInteractOutside={blockWhilePending}
		>
			<DialogHeader>
				<DialogTitle>{isEditing ? 'Edit product' : 'New product'}</DialogTitle>
				<DialogDescription>
					{isEditing
						? 'Changes are saved to this draft.'
						: 'New products are saved as drafts. Publish them when ready.'}
				</DialogDescription>
			</DialogHeader>
			<form
				id={FORM_ID}
				onSubmit={handleSubmit(handleSave)}
				noValidate
				aria-label={isEditing ? 'Edit product' : 'New product'}
				className='grid gap-5'
			>
				<fieldset disabled={isPending} className='grid gap-5'>
					<FormField
						id='product-title'
						label='Title'
						type='text'
						autoComplete='off'
						required
						error={errors.title?.message}
						{...register('title')}
					/>
					<FormTextareaField
						id='product-description'
						label='Description'
						rows={4}
						className='max-h-48'
						error={errors.description?.message}
						{...register('description')}
					/>
				</fieldset>
				<ProductImageField
					imageFile={imageFile}
					currentImageUrl={product?.imageUrl ?? null}
					hasCurrentImage={keepCurrentImage}
					error={errors.imageFile?.message}
					disabled={isPending}
					onSelect={handleImageSelect}
					onRemove={handleImageRemove}
				/>
				<FormError
					message={
						mutation.isError ? getErrorMessage(mutation.error) : undefined
					}
				/>
			</form>
			<DialogFooter>
				<DialogClose asChild>
					<Button type='button' variant='outline' disabled={isPending}>
						Cancel
					</Button>
				</DialogClose>
				<Button type='submit' form={FORM_ID} disabled={isPending}>
					{isPending ? pendingLabel : submitLabel}
				</Button>
			</DialogFooter>
		</DialogContent>
	);
}
