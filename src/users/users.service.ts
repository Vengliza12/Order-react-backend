import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomBytes, randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { derivePasswordKey } from './password.js';
import type { CreateUserDto } from './dto/create-user.dto.js';
import type { UpdateUserDto } from './dto/update-user.dto.js';
import type { StoredUser, User } from './entities/user.entity.js';

@Injectable()
export class UsersService {
  private readonly file = resolve(
    process.env.USERS_DATA_FILE ?? 'data/users.json',
  );
  private pending: Promise<unknown> = Promise.resolve();

  // Serialize requests so concurrent writes cannot overwrite each other.
  private transaction<T>(
    action: (users: StoredUser[]) => Promise<T>,
  ): Promise<T> {
    const operation = this.pending.then(async () => {
      let users: StoredUser[];
      try {
        users = JSON.parse(await readFile(this.file, 'utf8')) as StoredUser[];
        if (!Array.isArray(users)) throw new Error('Invalid users data file');
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
        users = [];
      }
      return action(users);
    });
    this.pending = operation.catch(() => undefined);
    return operation;
  }

  private async save(users: StoredUser[]): Promise<void> {
    await mkdir(dirname(this.file), { recursive: true });
    const temporary = `${this.file}.tmp`;
    await writeFile(temporary, JSON.stringify(users, null, 2), { mode: 0o600 });
    await rename(temporary, this.file);
  }

  private toPublic(user: StoredUser): User {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      roleId: user.roleId,
      status: user.status,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }

  private async credentials(password: string) {
    const passwordSalt = randomBytes(16).toString('hex');
    const hash = await derivePasswordKey(password, passwordSalt);
    return { passwordSalt, passwordHash: hash.toString('hex') };
  }

  private requireUser(users: StoredUser[], id: string): StoredUser {
    const user = users.find((item) => item.id === id);
    if (!user) throw new NotFoundException(`User ${id} not found`);
    return user;
  }

  private checkEmail(users: StoredUser[], email: string, exceptId?: string) {
    if (users.some((user) => user.id !== exceptId && user.email === email)) {
      throw new ConflictException('Email is already in use');
    }
  }

  create(dto: CreateUserDto): Promise<User> {
    return this.transaction(async (users) => {
      const email = dto.email.trim().toLowerCase();
      this.checkEmail(users, email);
      const now = new Date().toISOString();
      const user: StoredUser = {
        id: randomUUID(),
        name: dto.name.trim(),
        email,
        roleId: dto.roleId,
        status: dto.status ?? 'Active',
        createdAt: now,
        updatedAt: now,
        ...(await this.credentials(dto.password)),
      };
      users.push(user);
      await this.save(users);
      return this.toPublic(user);
    });
  }

  findAll(): Promise<User[]> {
    return this.transaction((users) =>
      Promise.resolve(users.map((user) => this.toPublic(user))),
    );
  }

  findOne(id: string): Promise<User> {
    return this.transaction((users) =>
      Promise.resolve(this.toPublic(this.requireUser(users, id))),
    );
  }

  findForAuthentication(email: string): Promise<StoredUser | undefined> {
    return this.transaction((users) =>
      Promise.resolve(users.find((user) => user.email === email)),
    );
  }

  update(id: string, dto: UpdateUserDto): Promise<User> {
    return this.transaction(async (users) => {
      const user = this.requireUser(users, id);
      if (dto.email !== undefined) {
        const email = dto.email.trim().toLowerCase();
        this.checkEmail(users, email, id);
        user.email = email;
      }
      if (dto.name !== undefined) user.name = dto.name.trim();
      if (dto.roleId !== undefined) user.roleId = dto.roleId;
      if (dto.status !== undefined) user.status = dto.status;
      if (dto.password !== undefined)
        Object.assign(user, await this.credentials(dto.password));
      user.updatedAt = new Date().toISOString();
      await this.save(users);
      return this.toPublic(user);
    });
  }

  remove(id: string): Promise<void> {
    return this.transaction(async (users) => {
      this.requireUser(users, id);
      await this.save(users.filter((user) => user.id !== id));
    });
  }
}
