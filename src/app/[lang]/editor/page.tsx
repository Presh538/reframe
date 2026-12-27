import EditorPage from '@/app/(en)/editor/page'

export { metadata } from '@/app/(en)/editor/page'

/**
 * The same editor, inside the language's own layout, so that opening it from the
 * homepage doesn't reload the page and lose a dropped file. Its text is still English.
 */
export default function LanguageEditorPage() {
  return <div lang="en" style={{ display: 'contents' }}><EditorPage /></div>
}
