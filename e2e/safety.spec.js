import{test,expect}from'@playwright/test';
test('restore is exclusive, preserves content, and narrow navigation returns',async({page})=>{
 await page.goto('/');await expect(page.getByLabel('Note title')).toBeVisible();await expect(page.getByText('Saved locally',{exact:true})).toBeVisible();
 const db=await(await page.request.get('/api/library')).json();const restored={...db,notes:[{...db.notes[0],id:'restored',title:'Restored note',body:'Preserved NUL: '+String.fromCharCode(0)+' content',pinned:false,trashed:false}]};
 await page.route('**/api/library',async route=>{if(route.request().method()==='PUT'){await new Promise(r=>setTimeout(r,500));}await route.continue();});
 page.once('dialog',d=>d.accept());await page.locator('input[type=file]').nth(1).setInputFiles({name:'backup.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(restored))});await page.keyboard.press('Control+n');await expect(page.getByLabel('Note title')).toHaveValue('Restored note');await expect(page.getByText('Saved locally',{exact:true})).toBeVisible();await page.reload();await expect(page.getByLabel('Note title')).toHaveValue('Restored note');expect((await(await page.request.get('/api/library')).json()).notes).toEqual(restored.notes);
 await page.setViewportSize({width:800,height:900});await page.getByLabel('Toggle sidebar').click();await expect(page.getByLabel('Back to notes')).toBeVisible();await page.getByRole('button',{name:/^All notes/}).click();await expect(page.getByLabel('Toggle sidebar')).toBeVisible();
});
test('stale tab reports conflict instead of overwriting edits',async({page,context})=>{
 await page.goto('/');await expect(page.getByLabel('Note title')).toBeVisible();const other=await context.newPage();await other.goto('/');await expect(other.getByLabel('Note title')).toBeVisible();await page.getByLabel('Note title').fill('First tab edit');await expect(page.getByText('Saved locally',{exact:true})).toBeVisible();await other.getByLabel('Note title').fill('Stale tab edit');await expect(other.getByRole('alert')).toContainText('Another tab changed this library');expect((await(await page.request.get('/api/library')).json()).notes[0].title).toBe('First tab edit');
});
