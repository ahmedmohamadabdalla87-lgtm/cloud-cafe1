
create policy "media admin all" on storage.objects for all to authenticated
  using (bucket_id = 'media' and public.has_role(auth.uid(),'admin'))
  with check (bucket_id = 'media' and public.has_role(auth.uid(),'admin'));
create policy "receipts admin read" on storage.objects for select to authenticated
  using (bucket_id = 'receipts' and public.has_role(auth.uid(),'admin'));
create policy "receipts admin delete" on storage.objects for delete to authenticated
  using (bucket_id = 'receipts' and public.has_role(auth.uid(),'admin'));
