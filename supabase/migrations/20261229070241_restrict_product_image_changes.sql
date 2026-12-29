drop policy "product_images_update_team" on storage.objects;

drop policy "product_images_delete_team" on storage.objects;

create policy "product_images_delete_team"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'product-images'
    and (storage.foldername(name))[1] = (select public.get_my_team_id())::text
    and not exists (
      select 1 from public.products p where p.image_path = storage.objects.name
    )
  );
