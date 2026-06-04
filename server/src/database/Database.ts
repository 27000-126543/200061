import * as fs from 'fs';
import * as path from 'path';

export class Database<T> {
  private filePath: string;
  private data: T;

  constructor(fileName: string, defaultData: T) {
    const dataDir = path.join(process.cwd(), 'data');
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    this.filePath = path.join(dataDir, fileName);
    this.data = this.load(defaultData);
  }

  private load(defaultData: T): T {
    try {
      if (fs.existsSync(this.filePath)) {
        const content = fs.readFileSync(this.filePath, 'utf-8');
        return JSON.parse(content);
      }
    } catch (error) {
      console.error(`加载数据文件 ${this.filePath} 失败:`, error);
    }
    return this.deepClone(defaultData);
  }

  save(): void {
    try {
      const content = JSON.stringify(this.data, null, 2);
      fs.writeFileSync(this.filePath, content, 'utf-8');
    } catch (error) {
      console.error(`保存数据文件 ${this.filePath} 失败:`, error);
    }
  }

  getData(): T {
    return this.data;
  }

  setData(data: T): void {
    this.data = data;
    this.save();
  }

  update(updater: (data: T) => void): void {
    updater(this.data);
    this.save();
  }

  private deepClone(obj: T): T {
    return JSON.parse(JSON.stringify(obj));
  }
}
