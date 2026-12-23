import {
  type CreationOptional,
  DataTypes,
  type ForeignKey,
  type InferAttributes,
  type InferCreationAttributes,
  Model,
} from 'sequelize';
import { sequelize } from '../../../config/database.js';

export class Classroom extends Model<
  InferAttributes<Classroom>,
  InferCreationAttributes<Classroom>
> {
  declare id: CreationOptional<string>;
  declare name: string;
  declare grade_level: string;
  declare academic_year_id: ForeignKey<string>;
  declare homeroom_teacher_id: CreationOptional<ForeignKey<string> | null>;
  declare description: CreationOptional<string | null>;
  declare create_at: CreationOptional<Date>;
  declare update_at: CreationOptional<Date>;
  declare delete_at: CreationOptional<Date | null>;
}

Classroom.init(
  {
    id: {
      type: DataTypes.BIGINT,
      primaryKey: true,
      autoIncrement: true,
    },
    name: {
      type: DataTypes.STRING(50),
      allowNull: false,
    },
    grade_level: {
      type: DataTypes.STRING(20),
      allowNull: false,
    },
    academic_year_id: {
      type: DataTypes.BIGINT,
      allowNull: false,
    },
    homeroom_teacher_id: {
      type: DataTypes.BIGINT,
      allowNull: true,
    },
    description: {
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
    modelName: 'Classroom',
    tableName: 'classrooms',
  },
);
