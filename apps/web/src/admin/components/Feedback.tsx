export function Feedback({ error, notice }: { error?: string; notice?: string }) {
  return (
    <>
      {error && <p className="form-feedback error" role="alert">{error}</p>}
      {notice && <p className="form-feedback success" role="status">{notice}</p>}
    </>
  )
}
