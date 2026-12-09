-- Write for Us: a note to the member author when staff request changes. admin_notes stay staff-only; this is the
-- only editorial text an author sees. Set on "request changes", cleared by the author's dashboard on resubmit.
-- Additive: no existing row changes.
alter table editorial_items add column if not exists author_note text not null default '';
alter table editorial_items add column if not exists author_note_at timestamptz;
