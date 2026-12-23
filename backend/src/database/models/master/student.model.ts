import {
  type CreationOptional,
  DataTypes,
  type ForeignKey,
  type InferAttributes,
  type InferCreationAttributes,
  Model,
} from 'sequelize';
import { sequelize } from '../../../config/database.js';

export class Student extends Model<
  InferAttributes<Student>,
  InferCreationAttributes<Student>
> {
  declare id: CreationOptional<string>;
  declare user_id: CreationOptional<ForeignKey<string> | null>;
  declare nis: string;
  declare nisn: CreationOptional<string | null>;
  declare name: string;
  declare gender_id: CreationOptional<ForeignKey<string> | null>;
  declare birth_place: CreationOptional<string | null>;
  declare birth_date: CreationOptional<string | null>;
  declare phone: CreationOptional<string | null>;
  declare address: CreationOptional<string | null>;
  declare parent_name: CreationOptional<string | null>;
  declare parent_phone: CreationOptional<string | null>;
  declare parent_address: CreationOptional<string | null>;
  declare create_at: CreationOptional<Date>;
  declare update_at: CreationOptional<Date>;
  declare delete_at: CreationOptional<Date | null>;
}

Student.init(
  {
    id: {
      type: DataTypes.BIGINT,
      primaryKey: true,
      autoIncrement: true,
    },
    user_id: {
      type: DataTypes.BIGINT,
      allowNull: true,
    },
    nis: {
      type: DataTypes.STRING(30),
      allowNull: false,
    },
    nisn: {
      type: DataTypes.STRING(30),
      allowNull: true,
    },
    name: {
      type: DataTypes.STRING(150),
      allowNull: false,
    },
    gender_id: {
      type: DataTypes.BIGINT,
      allowNull: true,
    },
    birth_place: {
      type: DataTypes.STRING(100),
      allowNull: true,
    },
    birth_date: {
      type: DataTypes.DATEONLY,
      allowNull: true,
    },
    phone: {
      type: DataTypes.STRING(20),
      allowNull: true,
    },
    address: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    parent_name: {
      type: DataTypes.STRING(150),
      allowNull: true,
    },
    parent_phone: {
      type: DataTypes.STRING(20),
      allowNull: true,
    },
    parent_address: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    create_at: {
      type: DataTypes.DATE,
      allowNull: false,
    },
    update_at: {
      type: DataTypes.DATE,
      allowNull: false,
    },
    delete_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },
  },
  {
    sequelize,
    modelName: 'Student',
    tableName: 'students',
  },
);
